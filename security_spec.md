# Security Specification — 分組抽籤室 Firestore Rules

## 1. Data Invariants
1. Every `/shares/{shareCode}` document must have `shareCode` matching the document ID (`^[a-zA-Z0-9_-]{6,24}$`) and `ownerId` strictly matching `request.auth.uid`.
2. Unauthenticated students may read (`get`) a single `/shares/{shareCode}` document only by knowing its exact random code. Unauthenticated enumeration (`list`) and all writes are denied.
3. Once a share's `status` becomes `'revoked'`, it is terminal-locked: no further updates are allowed, and its `students`, `groups`, and `extraColumns` lists must be cleared on revocation.
4. `createdAt`, `shareCode`, and `ownerId` are immutable after creation; timestamps must equal `request.time`.
5. `/teacherProfiles/{userId}` is strictly private to `userId == request.auth.uid` with `allow list: if false`.
6. All arrays are strictly bounded (`students <= 150`, `groups <= 60`, `extraColumns <= 20`) and all strings are size-bounded (`title <= 120`, `shareCode <= 24`, `ownerId <= 128`).

## 2. The "Dirty Dozen" Attack Payloads (All Must Fail with `PERMISSION_DENIED`)
1. Unauthenticated write to `/shares/abc12345`.
2. Verified user creating `/shares/abc12345` with `ownerId: "victim-uid"` (Identity Spoofing).
3. Unverified email user (`email_verified: false`) creating `/shares/abc12345`.
4. Shadow field injection: adding `isAdmin: true` on `/shares/abc12345` create or update.
5. Client-forged timestamp: `createdAt` set to a past client date instead of `request.time`.
6. Unauthenticated `list` query on `/shares`.
7. Cross-teacher `list` query attempting to read another teacher's shares.
8. Non-owner updating `/shares/abc12345` title or groups.
9. Re-activating a revoked share (`status: "revoked"` -> `status: "active"`).
10. Revoking a share without clearing student lists (`status: "revoked"`, `students: [{id:"1",name:"A"}]`).
11. Poisoned document ID (`/shares/a` shorter than 6 chars or >24 chars, or containing illegal characters).
12. Another user reading or writing `/teacherProfiles/victim-uid`.
