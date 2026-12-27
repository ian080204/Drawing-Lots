import * as XLSX from 'xlsx';
import type { GroupResult, Student } from '../types';

function neutralizeFormula(value: string): string {
  if (/^[=+\-@\t\r]/.test(value)) {
    return `'${value}`;
  }
  return value;
}

export function formatExportTimestamp(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}_${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
}

export function exportGroupsToExcel(params: {
  title: string;
  groups: GroupResult[];
  extraColumns: string[];
}): string {
  const { title, groups, extraColumns } = params;
  const cleanExtras = extraColumns.map((c) => c.trim()).filter(Boolean);
  const headers = ['組別', '學號/座號', '姓名', ...cleanExtras];

  const rows: string[][] = [headers.map(neutralizeFormula)];

  for (const group of groups) {
    for (const member of group.members) {
      rows.push([
        neutralizeFormula(group.groupName),
        neutralizeFormula(member.id),
        neutralizeFormula(member.name),
        ...cleanExtras.map(() => ''),
      ]);
    }
  }

  const worksheet = XLSX.utils.aoa_to_sheet(rows);
  worksheet['!cols'] = headers.map((header, idx) => {
    const maxContentLen = rows.reduce((max, row) => {
      const val = row[idx] ?? '';
      const width = Array.from(val).reduce((w, ch) => w + (ch.charCodeAt(0) > 127 ? 2.1 : 1.1), 0);
      return Math.max(max, width);
    }, Array.from(header).reduce((w, ch) => w + (ch.charCodeAt(0) > 127 ? 2.2 : 1.2), 0));
    return { wch: Math.min(40, Math.max(12, Math.ceil(maxContentLen + 4))) };
  });

  const workbook = XLSX.utils.book_new();
  const safeSheetName = (title.replace(/[\\/?*[\]:]/g, '').trim() || '分組名單').slice(0, 31);
  XLSX.utils.book_append_sheet(workbook, worksheet, safeSheetName);

  const fileName = `分組名單_${formatExportTimestamp()}.xlsx`;
  XLSX.writeFile(workbook, fileName);
  return fileName;
}

export async function importRosterFromExcel(file: File): Promise<Student[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('檔案中找不到工作表。');
  }
  const sheet = workbook.Sheets[firstSheetName];
  const rawRows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });

  const students: Student[] = [];
  for (let i = 0; i < rawRows.length && students.length < 150; i++) {
    const row = rawRows[i];
    if (!Array.isArray(row)) continue;
    const col0 = String(row[0] ?? '').trim();
    const col1 = String(row[1] ?? '').trim();
    const col2 = String(row[2] ?? '').trim();

    if (!col0 && !col1 && !col2) continue;

    if (
      i === 0 &&
      /(組別|學號|座號|編號|姓名|name|id)/i.test(`${col0} ${col1} ${col2}`)
    ) {
      continue;
    }

    if (col2 && /組/.test(col0)) {
      students.push({ id: col1.slice(0, 40) || String(students.length + 1).padStart(2, '0'), name: col2.slice(0, 60) });
      continue;
    }

    if (col1) {
      students.push({ id: col0.slice(0, 40) || String(students.length + 1).padStart(2, '0'), name: col1.slice(0, 60) });
    } else if (col0) {
      students.push({ id: String(students.length + 1).padStart(2, '0'), name: col0.slice(0, 60) });
    }
  }

  if (students.length === 0) {
    throw new Error('未在檔案中讀取到有效的學生名單，請確認欄位包含座號與姓名。');
  }

  return students;
}
