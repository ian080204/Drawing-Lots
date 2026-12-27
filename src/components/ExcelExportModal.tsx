import { useEffect, useState } from 'react';
import { AlertCircle, Download, Plus, X } from 'lucide-react';
import type { GroupResult } from '../types';
import { EXTRA_COLUMN_PRESETS } from '../data/defaultRoster';
import { exportGroupsToExcel } from '../utils/excel';

interface ExcelExportModalProps {
  open: boolean;
  title: string;
  groups: GroupResult[];
  extraColumns: string[];
  onChangeExtraColumns: (cols: string[]) => void;
  onClose: () => void;
  onGoToSetup: () => void;
  onNotify: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

export function ExcelExportModal({
  open,
  title,
  groups,
  extraColumns,
  onChangeExtraColumns,
  onClose,
  onGoToSetup,
  onNotify,
}: ExcelExportModalProps) {
  const [newCol, setNewCol] = useState('');

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const totalMembers = groups.reduce((sum, g) => sum + g.members.length, 0);
  const hasGroups = groups.length > 0 && totalMembers > 0;

  const handleAddCol = (colName: string) => {
    const cleaned = colName.trim().slice(0, 60);
    if (!cleaned) return;
    if (extraColumns.includes(cleaned)) {
      onNotify(`欄位「${cleaned}」已存在`, 'info');
      return;
    }
    if (extraColumns.length >= 20) {
      onNotify('自訂欄位上限為 20 欄', 'error');
      return;
    }
    onChangeExtraColumns([...extraColumns, cleaned]);
    setNewCol('');
  };

  const handleRemoveCol = (col: string) => {
    onChangeExtraColumns(extraColumns.filter((c) => c !== col));
  };

  const handleExport = () => {
    if (!hasGroups) {
      onNotify('請先完成分組再匯出', 'error');
      return;
    }
    try {
      const fileName = exportGroupsToExcel({ title, groups, extraColumns });
      onNotify(`已下載 ${fileName}`, 'success');
      onClose();
    } catch (error) {
      const msg = error instanceof Error ? error.message : '匯出失敗，請稍後再試';
      onNotify(msg, 'error');
    }
  };

  const previewRows = groups
    .flatMap((g) => g.members.map((m) => ({ groupName: g.groupName, id: m.id, name: m.name })))
    .slice(0, 4);

  const headers = ['組別', '學號/座號', '姓名', ...extraColumns];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="excel-export-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white border border-slate-200 rounded-2xl p-6 shadow-xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h2 id="excel-export-title" className="text-xl font-semibold text-slate-900">
              匯出 Excel 名單（.xlsx）
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              固定包含組別、學號/座號與姓名，並可附加空白欄位方便課堂評分或填寫報告題目。
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="關閉視窗"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!hasGroups ? (
          <div className="py-10 text-center space-y-4">
            <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center mx-auto">
              <AlertCircle className="w-6 h-6" />
            </div>
            <div>
              <p className="text-base font-semibold text-slate-900">請先完成分組再匯出</p>
              <p className="text-sm text-slate-500 mt-1">
                目前尚無已分配的分組名單，請先至「名冊設定」或「趣味抽籤」完成分組。
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onGoToSetup();
              }}
              className="px-5 py-2.5 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-xl transition-colors cursor-pointer"
            >
              前往進行分組
            </button>
          </div>
        ) : (
          <div className="space-y-6 pt-5">
            <div className="space-y-3">
              <label htmlFor="extra-col-input" className="block text-sm font-medium text-slate-800">
                自訂空白欄位（可選填）
              </label>
              <div className="flex gap-2">
                <input
                  id="extra-col-input"
                  type="text"
                  value={newCol}
                  maxLength={60}
                  onChange={(e) => setNewCol(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleAddCol(newCol);
                  }}
                  placeholder="輸入欄位名稱，例如：報告題目、加分紀錄"
                  className="flex-1 px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:border-[#1D4ED8] focus:bg-white outline-none"
                />
                <button
                  type="button"
                  onClick={() => handleAddCol(newCol)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  新增欄位
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span>快速加入：</span>
                {EXTRA_COLUMN_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => handleAddCol(preset)}
                    disabled={extraColumns.includes(preset)}
                    className="px-2.5 py-1 border border-slate-200 hover:border-[#1D4ED8] hover:text-[#1D4ED8] disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer"
                  >
                    + {preset}
                  </button>
                ))}
              </div>

              {extraColumns.length > 0 && (
                <div className="pt-2 space-y-1.5">
                  <p className="text-xs text-slate-500">已新增的空白欄位：</p>
                  <div className="flex flex-wrap gap-2">
                    {extraColumns.map((col) => (
                      <span
                        key={col}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-100 text-slate-800 rounded-lg"
                      >
                        {col}
                        <button
                          type="button"
                          onClick={() => handleRemoveCol(col)}
                          className="text-slate-400 hover:text-red-600 cursor-pointer"
                          aria-label={`移除欄位 ${col}`}
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-slate-500 tabular-nums">
                匯出格式預覽（共 {groups.length} 組 · {totalMembers} 筆資料，僅顯示前 {previewRows.length} 列）
              </p>
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                    <tr>
                      {headers.map((h) => (
                        <th key={h} className="px-3.5 py-2.5 whitespace-nowrap">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {previewRows.map((row, idx) => (
                      <tr key={`${row.id}-${idx}`}>
                        <td className="px-3.5 py-2 whitespace-nowrap font-medium">{row.groupName}</td>
                        <td className="px-3.5 py-2 whitespace-nowrap font-mono tabular-nums">{row.id}</td>
                        <td className="px-3.5 py-2 whitespace-nowrap">{row.name}</td>
                        {extraColumns.map((col) => (
                          <td key={col} className="px-3.5 py-2 text-slate-300">
                            —
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleExport}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-xl transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4" />
                下載 .xlsx 檔案
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
