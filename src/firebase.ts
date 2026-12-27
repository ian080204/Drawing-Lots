import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import type { GroupResult, GroupingMode, ShareSnapshot, Student } from './types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export const SHARE_CODE_PATTERN = /^[a-zA-Z0-9_-]{6,24}$/;
export const MAX_STUDENTS = 150;
export const MAX_GROUPS = 60;
export const MAX_EXTRA_COLUMNS = 20;
export const MAX_TITLE_LENGTH = 120;
export const MAX_COLUMN_LENGTH = 60;

export function generateShareCode(length = 8): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}

export async function signInTeacher(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutTeacher(): Promise<void> {
  await signOut(auth);
}

function sanitizeStudents(students: Student[]): Student[] {
  return students.slice(0, MAX_STUDENTS).map((s, idx) => ({
    id: String(s.id ?? idx + 1).trim().slice(0, 40) || String(idx + 1),
    name: String(s.name ?? '').trim().slice(0, 60) || `學生 ${idx + 1}`,
  }));
}

function sanitizeGroups(groups: GroupResult[]): GroupResult[] {
  return groups.slice(0, MAX_GROUPS).map((g, idx) => ({
    groupName: String(g.groupName ?? '').trim().slice(0, 60) || `第 ${idx + 1} 組`,
    targetSize: Number.isFinite(g.targetSize) ? Math.max(0, Math.min(MAX_STUDENTS, Math.floor(g.targetSize))) : g.members.length,
    members: sanitizeStudents(g.members),
  }));
}

function sanitizeExtraColumns(cols: string[]): string[] {
  return cols
    .map((c) => String(c).trim().slice(0, MAX_COLUMN_LENGTH))
    .filter((c) => c.length > 0)
    .slice(0, MAX_EXTRA_COLUMNS);
}

function sanitizeTitle(title: string): string {
  const cleaned = title.trim().slice(0, MAX_TITLE_LENGTH);
  return cleaned.length > 0 ? cleaned : '課堂分組名單';
}

export async function loadTeacherActiveShareCode(userId: string): Promise<string | null> {
  const path = `teacherProfiles/${userId}`;
  try {
    const snap = await getDoc(doc(db, 'teacherProfiles', userId));
    if (!snap.exists()) return null;
    const data = snap.data();
    const code = typeof data.activeShareCode === 'string' ? data.activeShareCode : '';
    return SHARE_CODE_PATTERN.test(code) ? code : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchShareSnapshot(shareCode: string): Promise<ShareSnapshot | null> {
  if (!SHARE_CODE_PATTERN.test(shareCode)) {
    return null;
  }
  const path = `shares/${shareCode}`;
  try {
    const snap = await getDoc(doc(db, 'shares', shareCode));
    if (!snap.exists()) {
      return null;
    }
    const data = snap.data() as ShareSnapshot;
    if (data.status !== 'active') {
      return {
        ...data,
        status: 'revoked',
        students: [],
        groups: [],
        extraColumns: [],
      };
    }
    return data;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createOrSyncShare(params: {
  userId: string;
  existingCode: string | null;
  title: string;
  mode: GroupingMode;
  students: Student[];
  groups: GroupResult[];
  extraColumns: string[];
}): Promise<string> {
  const { userId, existingCode, title, mode, students, groups, extraColumns } = params;
  const cleanTitle = sanitizeTitle(title);
  const cleanStudents = sanitizeStudents(students);
  const cleanGroups = sanitizeGroups(groups);
  const cleanExtraColumns = sanitizeExtraColumns(extraColumns);

  if (existingCode && SHARE_CODE_PATTERN.test(existingCode)) {
    const path = `shares/${existingCode}`;
    try {
      const existingSnap = await getDoc(doc(db, 'shares', existingCode));
      if (
        existingSnap.exists() &&
        existingSnap.data().ownerId === userId &&
        existingSnap.data().status === 'active'
      ) {
        await updateDoc(doc(db, 'shares', existingCode), {
          title: cleanTitle,
          mode,
          students: cleanStudents,
          groups: cleanGroups,
          extraColumns: cleanExtraColumns,
          updatedAt: serverTimestamp(),
        });
        return existingCode;
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  const newCode = generateShareCode(8);
  const batch = writeBatch(db);
  batch.set(doc(db, 'shares', newCode), {
    shareCode: newCode,
    ownerId: userId,
    title: cleanTitle,
    mode,
    status: 'active',
    students: cleanStudents,
    groups: cleanGroups,
    extraColumns: cleanExtraColumns,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'teacherProfiles', userId), {
    ownerId: userId,
    activeShareCode: newCode,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return newCode;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `shares/${newCode}`);
  }
}

export async function rotateShareLink(params: {
  userId: string;
  oldCode: string | null;
  title: string;
  mode: GroupingMode;
  students: Student[];
  groups: GroupResult[];
  extraColumns: string[];
}): Promise<string> {
  const { userId, oldCode, title, mode, students, groups, extraColumns } = params;
  const newCode = generateShareCode(8);
  const batch = writeBatch(db);

  if (oldCode && SHARE_CODE_PATTERN.test(oldCode)) {
    const oldRef = doc(db, 'shares', oldCode);
    const oldSnap = await getDoc(oldRef).catch(() => null);
    if (oldSnap?.exists() && oldSnap.data().ownerId === userId && oldSnap.data().status === 'active') {
      batch.update(oldRef, {
        status: 'revoked',
        students: [],
        groups: [],
        extraColumns: [],
        updatedAt: serverTimestamp(),
      });
    }
  }

  batch.set(doc(db, 'shares', newCode), {
    shareCode: newCode,
    ownerId: userId,
    title: sanitizeTitle(title),
    mode,
    status: 'active',
    students: sanitizeStudents(students),
    groups: sanitizeGroups(groups),
    extraColumns: sanitizeExtraColumns(extraColumns),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'teacherProfiles', userId), {
    ownerId: userId,
    activeShareCode: newCode,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return newCode;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `shares/${newCode}`);
  }
}

export async function revokeShareLink(userId: string, shareCode: string): Promise<void> {
  if (!SHARE_CODE_PATTERN.test(shareCode)) return;
  const batch = writeBatch(db);
  const shareRef = doc(db, 'shares', shareCode);
  batch.update(shareRef, {
    status: 'revoked',
    students: [],
    groups: [],
    extraColumns: [],
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'teacherProfiles', userId), {
    ownerId: userId,
    activeShareCode: '',
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `shares/${shareCode}`);
  }
}

export { setDoc };
