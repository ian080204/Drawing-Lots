import { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileSpreadsheet,
  Minus,
  Plus,
  RefreshCw,
  Shuffle,
  Trash2,
  Upload,
  UserPlus,
  Dices,
} from 'lucide-react';
import type { GroupDefinition, GroupingMode, Student } from '../types';
import {
  type AllocationPlan,
  generateNumberedStudents,
  parseRosterText,
} from '../utils/grouping';
import { importRosterFromExcel } from '../utils/excel';
import { generateRandomSampleStudents } from '../data/defaultRoster';

interface RosterSetupViewProps {
  title: string;
  mode: GroupingMode;
  evenGroupCount: number;
  customGroups: GroupDefinition[];
  students: Student[];
  plan: AllocationPlan;
  onChangeTitle: (value: string) => void;
  onChangeMode: (mode: GroupingMode) => void;
  onChangeEvenGroupCount: (count: number) => void;
  onChangeCustomGroups: (groups: GroupDefinition[]) => void;
  onChangeStudents: (students: Student[]) => void;
  onInstantGroup: () => void;
  onGoToGame: () => void;
  onRequestClearAll: () => void;
  onNotify: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

export function RosterSetupView({
  title,
  mode,
  evenGroupCount,
  customGroups,
  students,
  plan,
  onChangeTitle,
  onChangeMode,
  onChangeEvenGroupCount,
  onChangeCustomGroups,
  onChangeStudents,
  onInstantGroup,
  onGoToGame,
  onRequestClearAll,
  onNotify,
}: RosterSetupViewProps) {
  const [inputTab, setInputTab] = useState<'list' | 'batch'>('list');
  const [batchText, setBatchText] = useState('');
  const [quickCount, setQuickCount] = useState(String(students.length || 24));
  const [newStudentId, setNewStudentId] = useState('');
  const [newStudentName, setNewStudentName] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleBatchApply = () => {
    const parsed = parseRosterText(batchText);
    if (parsed.length === 0) {
      onNotify('請先輸入至少一筆名單內容', 'error');
      return;
    }
    onChangeStudents(parsed);
    setQuickCount(String(parsed.length));
    setInputTab('list');
    onNotify(`已匯入 ${parsed.length} 位學生名單`, 'success');
  };

  const handleGenerateCount = () => {
    const count = Number(quickCount);
    if (!Number.isFinite(count) || count < 1 || count > 150) {
      onNotify('人數請輸入 1 到 150 之間的整數', 'error');
      return;
    }
    const generated = generateNumberedStudents(count);
    onChangeStudents(generated);
    onNotify(`已產生 ${generated.length} 位編號名單`, 'success');
  };

  const handleRefreshSampleRoster = () => {
    const parsedCount = Number(quickCount);
    const targetCount =
      Number.isFinite(parsedCount) && parsedCount >= 1 && parsedCount <= 150
        ? Math.floor(parsedCount)
        : students.length || 24;
    const refreshed = generateRandomSampleStudents(targetCount);
    onChangeStudents(refreshed);
    setQuickCount(String(refreshed.length));
    onNotify(`已刷新 ${refreshed.length} 位學生名單`, 'success');
  };

  const handleAddStudent = () => {
    if (students.length >= 150) {
      onNotify('名單上限為 150 人', 'error');
      return;
    }
    const nextNum = String(students.length + 1).padStart(2, '0');
    const id = newStudentId.trim() || nextNum;
    const name = newStudentName.trim();
    if (!name) {
      onNotify('請輸入學生姓名', 'error');
      return;
    }
    onChangeStudents([...students, { id: id.slice(0, 40), name: name.slice(0, 60) }]);
    setNewStudentId('');
    setNewStudentName('');
    setQuickCount(String(students.length + 1));
  };

  const handleRemoveStudent = (idx: number) => {
    const updated = students.filter((_, i) => i !== idx);
    onChangeStudents(updated);
    setQuickCount(String(updated.length));
  };

  const handleImportFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const imported = await importRosterFromExcel(file);
      onChangeStudents(imported);
      setQuickCount(String(imported.length));
      onNotify(`已從 Excel 匯入 ${imported.length} 位學生`, 'success');
    } catch (error) {
      const msg = error instanceof Error ? error.message : '匯入失敗，請檢查檔案格式';
      onNotify(msg, 'error');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleAddCustomGroup = () => {
    if (customGroups.length >= 60) {
      onNotify('組數上限為 60 組', 'error');
      return;
    }
    const nextIndex = customGroups.length + 1;
    onChangeCustomGroups([
      ...customGroups,
      { id: `g-${Date.now()}-${nextIndex}`, groupName: `第 ${nextIndex} 組`, targetSize: 0 },
    ]);
  };

  const handleAutoBalanceCustom = () => {
    const count = customGroups.length;
    if (count === 0 || students.length === 0) return;
    const base = Math.floor(students.length / count);
    const remainder = students.length % count;
    onChangeCustomGroups(
      customGroups.map((g, idx) => ({
        ...g,
        targetSize: idx < remainder ? base + 1 : base,
      }))
    );
    onNotify('已依目前組數平均填入各組人數', 'info');
  };

  const updateCustomGroup = (id: string, patch: Partial<GroupDefinition>) => {
    onChangeCustomGroups(customGroups.map((g) => (g.id === id ? { ...g, ...patch } : g)));
  };

  const removeCustomGroup = (id: string) => {
    onChangeCustomGroups(customGroups.filter((g) => g.id !== id));
  };

  const customTotalAssigned = customGroups.reduce((sum, g) => sum + (g.targetSize || 0), 0);

  return (
    <div className="space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-slate-500 mb-2">
            步驟 1 · 設定名冊與分組規則
          </p>
          <h1 className="text-[clamp(1.75rem,3vw,2.5rem)] font-bold tracking-tight text-slate-900 leading-tight mb-2">
            準備本次課堂分組
          </h1>
          <p className="text-sm md:text-base text-slate-600 leading-relaxed">
            可手動輸入名單、批量貼上或匯入 Excel，並選擇平均分組或自訂每組不同人數。所有設定會自動暫存於本機瀏覽器。
          </p>
        </div>

        <div className="w-full lg:w-80 shrink-0">
          <label htmlFor="session-title" className="block text-xs font-medium text-slate-600 mb-1.5">
            活動／分組標題
          </label>
          <input
            id="session-title"
            type="text"
            value={title}
            maxLength={120}
            onChange={(e) => onChangeTitle(e.target.value)}
            placeholder="例如：第 1 次分組討論"
            className="w-full px-3.5 py-2.5 text-sm font-medium bg-white border border-slate-200 rounded-xl focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15 outline-none transition-shadow"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 bg-white border border-slate-200/90 rounded-2xl p-5 md:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">學生名冊</h2>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                目前共 {students.length} 人 · 上限 150 人
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setInputTab('list')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    inputTab === 'list'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  逐筆管理
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBatchText(students.map((s) => `${s.id}\t${s.name}`).join('\n'));
                    setInputTab('batch');
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    inputTab === 'batch'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  批量貼上
                </button>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                className="hidden"
                onChange={(e) => void handleImportFile(e.target.files?.[0])}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                匯入 Excel
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 py-4 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <label htmlFor="quick-count-input" className="text-xs font-medium text-slate-600 whitespace-nowrap">
                快速產生人數
              </label>
              <input
                id="quick-count-input"
                type="number"
                min={1}
                max={150}
                value={quickCount}
                onChange={(e) => setQuickCount(e.target.value)}
                className="w-20 px-2.5 py-1.5 text-sm font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-lg focus:border-[#1D4ED8] focus:bg-white outline-none"
              />
              <button
                type="button"
                onClick={handleGenerateCount}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                產生座號名單
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleRefreshSampleRoster}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#1D4ED8] hover:bg-[#1D4ED8]/10 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                刷新名單
              </button>
              <button
                type="button"
                onClick={onRequestClearAll}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                清空重設
              </button>
            </div>
          </div>

          {inputTab === 'batch' ? (
            <div className="pt-4 space-y-3">
              <p className="text-xs text-slate-500">
                每行一位學生。可輸入「學號/座號 姓名」（以空白、Tab 或逗號分隔），或只貼上姓名自動編號。
              </p>
              <textarea
                rows={11}
                value={batchText}
                onChange={(e) => setBatchText(e.target.value)}
                placeholder={'01 王小明\n02 林小華\n03 陳大文'}
                className="w-full p-3.5 text-sm font-mono leading-relaxed bg-slate-50 border border-slate-200 rounded-xl focus:border-[#1D4ED8] focus:bg-white outline-none resize-y"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setInputTab('list')}
                  className="px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={handleBatchApply}
                  className="px-4 py-2 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-xl transition-colors cursor-pointer"
                >
                  套用此名單
                </button>
              </div>
            </div>
          ) : (
            <div className="pt-4 space-y-4">
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={newStudentId}
                  onChange={(e) => setNewStudentId(e.target.value)}
                  placeholder="座號/學號（可自動）"
                  maxLength={40}
                  className="sm:w-36 px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-xl focus:border-[#1D4ED8] focus:bg-white outline-none"
                />
                <input
                  type="text"
                  value={newStudentName}
                  onChange={(e) => setNewStudentName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleAddStudent();
                  }}
                  placeholder="輸入學生姓名後按 Enter 新增"
                  maxLength={60}
                  className="flex-1 px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:border-[#1D4ED8] focus:bg-white outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddStudent}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  新增
                </button>
              </div>

              {students.length === 0 ? (
                <div className="py-12 text-center border border-dashed border-slate-200 rounded-xl">
                  <FileSpreadsheet className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                  <p className="text-sm font-medium text-slate-600">目前還沒有學生名單</p>
                  <p className="text-xs text-slate-400 mt-1">
                    可在上方逐筆新增、批量貼上，或匯入 Excel 檔案
                  </p>
                </div>
              ) : (
                <div className="max-h-[400px] overflow-y-auto pr-1 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                  {students.map((student, idx) => (
                    <div
                      key={`${student.id}-${idx}`}
                      className="flex items-center justify-between gap-2 px-3 py-2 border border-slate-100 hover:border-slate-200 bg-slate-50/60 rounded-lg group transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-xs font-mono tabular-nums text-slate-400 shrink-0 w-7">
                          {student.id}
                        </span>
                        <span className="text-sm font-medium text-slate-800 truncate">
                          {student.name}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveStudent(idx)}
                        className="p-1 text-slate-300 hover:text-red-600 rounded transition-colors opacity-80 sm:opacity-0 sm:group-hover:opacity-100 cursor-pointer shrink-0"
                        aria-label={`刪除 ${student.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>

        <section className="lg:col-span-5 bg-white border border-slate-200/90 rounded-2xl p-5 md:p-6 space-y-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-slate-900">分組規則</h2>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              總人數 {students.length}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => onChangeMode('even')}
              className={`py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'even'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              平均分組
            </button>
            <button
              type="button"
              onClick={() => onChangeMode('custom')}
              className={`py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'custom'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              自訂每組人數
            </button>
          </div>

          {mode === 'even' ? (
            <div className="space-y-5">
              <div>
                <label htmlFor="even-group-count" className="block text-sm font-medium text-slate-700 mb-2">
                  要分成幾組？
                </label>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onChangeEvenGroupCount(Math.max(1, evenGroupCount - 1))}
                    className="w-11 h-11 flex items-center justify-center border border-slate-200 hover:bg-slate-50 rounded-xl text-slate-700 transition-colors cursor-pointer"
                    aria-label="減少組數"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <input
                    id="even-group-count"
                    type="number"
                    min={1}
                    max={Math.max(1, students.length || 60)}
                    value={evenGroupCount}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10);
                      onChangeEvenGroupCount(Number.isFinite(val) ? val : 0);
                    }}
                    className="flex-1 h-11 text-center text-xl font-bold font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-xl focus:border-[#1D4ED8] focus:bg-white outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => onChangeEvenGroupCount(Math.min(60, evenGroupCount + 1))}
                    className="w-11 h-11 flex items-center justify-center border border-slate-200 hover:bg-slate-50 rounded-xl text-slate-700 transition-colors cursor-pointer"
                    aria-label="增加組數"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-xs text-slate-500 mt-2.5 leading-relaxed">
                  系統會依總人數平均計算，若有餘數將依序補到前面幾組（例如 25 人分 4 組：7、6、6、6 人）。
                </p>
              </div>

              {plan.targets.length > 0 && (
                <div className="border-t border-slate-100 pt-4">
                  <p className="text-xs font-medium text-slate-500 mb-3">各組人數預覽</p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-48 overflow-y-auto">
                    {plan.targets.map((t) => (
                      <div
                        key={t.groupName}
                        className="flex items-center justify-between px-3 py-2 bg-slate-50 rounded-lg text-sm"
                      >
                        <span className="text-slate-700 truncate">{t.groupName}</span>
                        <span className="font-mono tabular-nums font-semibold text-slate-900">
                          {t.targetSize} 人
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span className="tabular-nums">
                  已分配 <strong className="font-mono text-slate-900">{customTotalAssigned}</strong> / {students.length} 人
                </span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleAutoBalanceCustom}
                    className="font-medium text-[#1D4ED8] hover:underline cursor-pointer"
                  >
                    自動平分人數
                  </button>
                  <button
                    type="button"
                    onClick={handleAddCustomGroup}
                    className="inline-flex items-center gap-1 font-medium text-slate-700 hover:text-slate-900 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    新增組別
                  </button>
                </div>
              </div>

              <div className="max-h-72 overflow-y-auto pr-1 space-y-2">
                {customGroups.map((group) => (
                  <div
                    key={group.id}
                    className="flex items-center gap-2 p-2 bg-slate-50 rounded-xl border border-slate-100"
                  >
                    <input
                      type="text"
                      value={group.groupName}
                      maxLength={60}
                      onChange={(e) => updateCustomGroup(group.id, { groupName: e.target.value })}
                      className="flex-1 min-w-0 px-2.5 py-1.5 text-sm font-medium bg-white border border-slate-200 rounded-lg focus:border-[#1D4ED8] outline-none"
                    />
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          updateCustomGroup(group.id, {
                            targetSize: Math.max(0, group.targetSize - 1),
                          })
                        }
                        className="w-8 h-8 flex items-center justify-center bg-white border border-slate-200 hover:bg-slate-100 rounded-lg text-slate-700 cursor-pointer"
                        aria-label="減少此組人數"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <input
                        type="number"
                        min={0}
                        max={150}
                        value={group.targetSize}
                        onChange={(e) => {
                          const v = parseInt(e.target.value, 10);
                          updateCustomGroup(group.id, {
                            targetSize: Number.isFinite(v) ? Math.max(0, Math.min(150, v)) : 0,
                          });
                        }}
                        className="w-12 h-8 text-center text-sm font-mono tabular-nums font-semibold bg-white border border-slate-200 rounded-lg focus:border-[#1D4ED8] outline-none"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateCustomGroup(group.id, {
                            targetSize: Math.min(150, group.targetSize + 1),
                          })
                        }
                        className="w-8 h-8 flex items-center justify-center bg-white border border-slate-200 hover:bg-slate-100 rounded-lg text-slate-700 cursor-pointer"
                        aria-label="增加此組人數"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeCustomGroup(group.id)}
                      className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg transition-colors cursor-pointer shrink-0"
                      aria-label={`刪除 ${group.groupName}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div
            className={`flex items-start gap-2.5 px-4 py-3 rounded-xl text-sm border ${
              plan.valid
                ? 'bg-emerald-50/80 border-emerald-200 text-emerald-900'
                : plan.remaining < 0
                ? 'bg-red-50/80 border-red-200 text-red-900'
                : 'bg-amber-50/80 border-amber-200 text-amber-900'
            }`}
            role="status"
          >
            {plan.valid ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle
                className={`w-5 h-5 shrink-0 mt-0.5 ${
                  plan.remaining < 0 ? 'text-red-700' : 'text-amber-700'
                }`}
              />
            )}
            <div>
              <p className="font-semibold">{plan.valid ? '人數配置完成' : plan.statusMessage}</p>
              <p className="text-xs mt-0.5 opacity-90 leading-relaxed">
                {plan.valid ? plan.statusMessage : plan.errorMessage}
              </p>
            </div>
          </div>

          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              disabled={!plan.valid}
              onClick={onGoToGame}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:bg-slate-300 disabled:cursor-not-allowed rounded-xl transition-colors cursor-pointer"
            >
              <Dices className="w-4 h-4" />
              進入趣味抽籤（輪盤／爬梯子）
            </button>
            <button
              type="button"
              disabled={!plan.valid}
              onClick={onInstantGroup}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 disabled:cursor-not-allowed rounded-xl transition-colors cursor-pointer"
            >
              <Shuffle className="w-4 h-4" />
              直接隨機完成分組
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
