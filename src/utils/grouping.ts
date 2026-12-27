import type { GroupDefinition, GroupResult, GroupingMode, Student } from '../types';

export interface AllocationPlan {
  valid: boolean;
  errorMessage: string | null;
  statusMessage: string;
  remaining: number;
  targets: { groupName: string; targetSize: number }[];
}

export function computeAllocationPlan(
  studentsCount: number,
  mode: GroupingMode,
  evenGroupCount: number,
  customGroups: GroupDefinition[]
): AllocationPlan {
  if (studentsCount <= 0) {
    return {
      valid: false,
      errorMessage: '請先新增至少 1 位學生名單。',
      statusMessage: '尚未輸入名單',
      remaining: 0,
      targets: [],
    };
  }

  if (mode === 'even') {
    const count = Math.floor(evenGroupCount);
    if (!Number.isFinite(count) || count < 1) {
      return {
        valid: false,
        errorMessage: '組數至少需要為 1 組。',
        statusMessage: '請調整組數',
        remaining: studentsCount,
        targets: [],
      };
    }
    if (count > studentsCount) {
      return {
        valid: false,
        errorMessage: `組數（${count} 組）不可超過總人數（${studentsCount} 人），請減少組數或增加名單。`,
        statusMessage: '組數超過總人數',
        remaining: studentsCount - count,
        targets: [],
      };
    }

    const base = Math.floor(studentsCount / count);
    const remainder = studentsCount % count;
    const targets = Array.from({ length: count }, (_, i) => ({
      groupName: `第 ${i + 1} 組`,
      targetSize: i < remainder ? base + 1 : base,
    }));

    const statusMessage =
      remainder === 0
        ? `平均分配完成：共 ${count} 組，每組 ${base} 人`
        : `平均分配完成：前 ${remainder} 組各 ${base + 1} 人，其餘 ${count - remainder} 組各 ${base} 人`;

    return {
      valid: true,
      errorMessage: null,
      statusMessage,
      remaining: 0,
      targets,
    };
  }

  if (customGroups.length === 0) {
    return {
      valid: false,
      errorMessage: '請至少新增 1 個組別。',
      statusMessage: `還差 ${studentsCount} 人未分配`,
      remaining: studentsCount,
      targets: [],
    };
  }

  if (customGroups.length > studentsCount) {
    return {
      valid: false,
      errorMessage: `組數（${customGroups.length} 組）不可超過總人數（${studentsCount} 人），請減少組數。`,
      statusMessage: '組數超過總人數',
      remaining: studentsCount - customGroups.length,
      targets: [],
    };
  }

  const normalized = customGroups.map((g, i) => ({
    groupName: g.groupName.trim() || `第 ${i + 1} 組`,
    targetSize: Math.max(0, Math.floor(Number.isFinite(g.targetSize) ? g.targetSize : 0)),
  }));

  const assignedSum = normalized.reduce((sum, g) => sum + g.targetSize, 0);
  const remaining = studentsCount - assignedSum;

  if (remaining > 0) {
    return {
      valid: false,
      errorMessage: `還差 ${remaining} 人未分配，請調整各組人數使其總和等於 ${studentsCount} 人。`,
      statusMessage: `還差 ${remaining} 人未分配`,
      remaining,
      targets: normalized,
    };
  }

  if (remaining < 0) {
    const over = Math.abs(remaining);
    return {
      valid: false,
      errorMessage: `超出 ${over} 人，請調整各組人數使其總和等於 ${studentsCount} 人。`,
      statusMessage: `超出 ${over} 人，請調整`,
      remaining,
      targets: normalized,
    };
  }

  const hasEmptyGroup = normalized.some((g) => g.targetSize === 0);
  if (hasEmptyGroup) {
    return {
      valid: false,
      errorMessage: '自訂組別中有 0 人組別，請填入至少 1 人或刪除該組。',
      statusMessage: '存在 0 人組別',
      remaining: 0,
      targets: normalized,
    };
  }

  return {
    valid: true,
    errorMessage: null,
    statusMessage: `人數配置完成：共 ${normalized.length} 組，合計 ${studentsCount} 人`,
    remaining: 0,
    targets: normalized,
  };
}

export function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function assignStudentsRandomly(
  students: Student[],
  targets: { groupName: string; targetSize: number }[]
): GroupResult[] {
  const shuffled = shuffleArray(students);
  const results: GroupResult[] = [];
  let cursor = 0;

  for (const target of targets) {
    const members = shuffled.slice(cursor, cursor + target.targetSize);
    cursor += target.targetSize;
    results.push({
      groupName: target.groupName,
      targetSize: target.targetSize,
      members,
    });
  }

  return results;
}

export function createEmptyGroups(targets: { groupName: string; targetSize: number }[]): GroupResult[] {
  return targets.map((t) => ({
    groupName: t.groupName,
    targetSize: t.targetSize,
    members: [],
  }));
}

export function parseRosterText(raw: string): Student[] {
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  return lines.slice(0, 150).map((line, index) => {
    const parts = line.split(/[\t,，;；]+|\s{1,}/).filter(Boolean);
    if (parts.length >= 2) {
      return {
        id: parts[0].slice(0, 40),
        name: parts.slice(1).join(' ').slice(0, 60),
      };
    }
    return {
      id: String(index + 1).padStart(2, '0'),
      name: line.slice(0, 60),
    };
  });
}

export function generateNumberedStudents(count: number): Student[] {
  const safeCount = Math.max(0, Math.min(150, Math.floor(count)));
  return Array.from({ length: safeCount }, (_, i) => {
    const num = String(i + 1).padStart(safeCount >= 100 ? 3 : 2, '0');
    return { id: num, name: `學生 ${num}` };
  });
}
