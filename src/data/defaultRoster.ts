import type { Student, GroupDefinition } from '../types';

export const DEFAULT_STUDENTS: Student[] = [
  { id: '01', name: '許凱傑' },
  { id: '02', name: '林詩涵' },
  { id: '03', name: '陳昱辰' },
  { id: '04', name: '郭怡婷' },
  { id: '05', name: '吳承翰' },
  { id: '06', name: '張芷寧' },
  { id: '07', name: '鄭宇翔' },
  { id: '08', name: '黃佩珊' },
  { id: '09', name: '蔡宗穎' },
  { id: '10', name: '謝旻妤' },
  { id: '11', name: '廖柏宇' },
  { id: '12', name: '王心怡' },
  { id: '13', name: '楊冠霆' },
  { id: '14', name: '劉書妤' },
  { id: '15', name: '賴俊霖' },
  { id: '16', name: '李宛蓉' },
  { id: '17', name: '曾明哲' },
  { id: '18', name: '洪苡安' },
  { id: '19', name: '邱振宇' },
  { id: '20', name: '莊雅涵' },
  { id: '21', name: '周敬翔' },
  { id: '22', name: '潘佳蓉' },
  { id: '23', name: '蘇恩睿' },
  { id: '24', name: '江庭瑜' },
];

const SURNAMES = [
  '陳', '林', '黃', '張', '李', '王', '吳', '劉', '蔡', '楊',
  '許', '鄭', '謝', '郭', '洪', '曾', '邱', '廖', '賴', '周',
  '徐', '蘇', '葉', '莊', '呂', '江', '何', '蕭', '羅', '高',
  '潘', '簡', '朱', '鍾', '彭', '游', '詹', '胡', '施', '沈',
];

const GIVEN_NAMES = [
  '宇軒', '品妍', '承恩', '思妤', '家豪', '語晨', '子涵', '柏翰',
  '詠晴', '宥廷', '哲維', '欣霓', '明叡', '宜蓁', '偉誠', '庭安',
  '凱文', '淳雅', '翊宸', '品潔', '冠宇', '沛彤', '昱辰', '詩涵',
  '怡婷', '承翰', '芷寧', '宇翔', '佩珊', '宗穎', '旻妤', '柏宇',
  '心怡', '冠霆', '書妤', '俊霖', '宛蓉', '明哲', '苡安', '振宇',
  '雅涵', '敬翔', '佳蓉', '恩睿', '庭瑜', '睿澤', '郁婷', '辰皓',
  '昀霏', '凱翔', '若琪', '政宏', '予晴', '子揚', '采蓉', '致遠',
  '欣儀', '皓宇', '安琪', '立德', '品璇', '建宇', '巧微', '俊熙',
];

export function generateRandomSampleStudents(count: number): Student[] {
  const safeCount = Math.max(1, Math.min(150, Math.floor(count)));
  const usedNames = new Set<string>();
  const students: Student[] = [];

  for (let i = 0; i < safeCount; i++) {
    let fullName = '';
    for (let attempt = 0; attempt < 30; attempt++) {
      const surname = SURNAMES[Math.floor(Math.random() * SURNAMES.length)];
      const given = GIVEN_NAMES[Math.floor(Math.random() * GIVEN_NAMES.length)];
      const candidate = `${surname}${given}`;
      if (!usedNames.has(candidate)) {
        fullName = candidate;
        usedNames.add(candidate);
        break;
      }
    }
    if (!fullName) {
      fullName = `學生 ${String(i + 1).padStart(safeCount >= 100 ? 3 : 2, '0')}`;
    }
    students.push({
      id: String(i + 1).padStart(safeCount >= 100 ? 3 : 2, '0'),
      name: fullName,
    });
  }

  return students;
}

export const DEFAULT_CUSTOM_GROUPS: GroupDefinition[] = [
  { id: 'g-1', groupName: '第 1 組', targetSize: 6 },
  { id: 'g-2', groupName: '第 2 組', targetSize: 6 },
  { id: 'g-3', groupName: '第 3 組', targetSize: 6 },
  { id: 'g-4', groupName: '第 4 組', targetSize: 6 },
];

export const EXTRA_COLUMN_PRESETS = ['報告題目', '組長簽名', '評分', '備註'];
