import { useMemo, useState } from 'react';
import {
  Download,
  QrCode,
  Search,
  Shuffle,
  Users,
} from 'lucide-react';
import type { GroupResult } from '../types';

interface ResultsViewProps {
  title: string;
  groups: GroupResult[];
  lastGroupedAt: string | null;
  onMoveMember: (fromGroupIdx: number, memberIdx: number, toGroupIdx: number) => void;
  onRequestRegroup: () => void;
  onOpenExport: () => void;
  onGoToShare: () => void;
  onGoToSetup: () => void;
}

export function ResultsView({
  title,
  groups,
  lastGroupedAt,
  onMoveMember,
  onRequestRegroup,
  onOpenExport,
  onGoToShare,
  onGoToSetup,
}: ResultsViewProps) {
  const [query, setQuery] = useState('');

  const totalMembers = groups.reduce((sum, g) => sum + g.members.length, 0);
  const trimmedQuery = query.trim().toLowerCase();

  const filteredGroups = useMemo(() => {
    if (!trimmedQuery) return groups.map((group, idx) => ({ group, idx }));
    return groups
      .map((group, idx) => ({ group, idx }))
      .filter(
        ({ group }) =>
          group.groupName.toLowerCase().includes(trimmedQuery) ||
          group.members.some(
            (m) =>
              m.name.toLowerCase().includes(trimmedQuery) ||
              m.id.toLowerCase().includes(trimmedQuery)
          )
      );
  }, [groups, trimmedQuery]);

  if (groups.length === 0 || totalMembers === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center max-w-xl mx-auto">
        <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto mb-4">
          <Users className="w-6 h-6" />
        </div>
        <h1 className="text-xl font-semibold text-slate-900 mb-2">尚未產生分組結果</h1>
        <p className="text-sm text-slate-600 mb-6">
          請先設定名單與組數，完成隨機抽籤或直接分組後即可在此檢視與投影。
        </p>
        <button
          type="button"
          onClick={onGoToSetup}
          className="px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-xl transition-colors cursor-pointer"
        >
          前往名冊設定
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 mb-1">
            步驟 3 · 投影展示與微調名單
          </p>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900">
            {title || '分組結果'}
          </h1>
          <p className="text-sm text-slate-600 mt-1 tabular-nums">
            共 {groups.length} 組
            <span className="mx-2 text-slate-300">·</span>
            {totalMembers} 位成員
            {lastGroupedAt && (
              <>
                <span className="mx-2 text-slate-300">·</span>
                更新於 {lastGroupedAt}
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onRequestRegroup}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Shuffle className="w-4 h-4" />
            重新分組
          </button>
          <button
            type="button"
            onClick={onGoToShare}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <QrCode className="w-4 h-4" />
            產生 QR Code 分享
          </button>
          <button
            type="button"
            onClick={onOpenExport}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            匯出 Excel
          </button>
        </div>
      </div>

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="搜尋姓名、座號或組別…"
          className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15 outline-none"
        />
      </div>

      {filteredGroups.length === 0 ? (
        <div className="py-12 text-center bg-white border border-slate-200 rounded-2xl">
          <p className="text-sm text-slate-500">找不到符合「{query}」的組別或學生。</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredGroups.map(({ group, idx: groupIdx }) => (
            <article
              key={`${group.groupName}-${groupIdx}`}
              className="bg-white border border-slate-200/90 rounded-2xl p-5 flex flex-col"
            >
              <div className="flex items-baseline justify-between gap-2 pb-3 mb-3 border-b border-slate-100">
                <h2 className="text-xl font-bold text-slate-900 truncate">{group.groupName}</h2>
                <span className="text-sm font-mono tabular-nums font-medium text-slate-500 shrink-0">
                  {group.members.length} 人
                </span>
              </div>

              <ul className="space-y-2 flex-1">
                {group.members.map((member, memberIdx) => {
                  const isMatch =
                    trimmedQuery.length > 0 &&
                    (member.name.toLowerCase().includes(trimmedQuery) ||
                      member.id.toLowerCase().includes(trimmedQuery));
                  return (
                    <li
                      key={`${member.id}-${memberIdx}`}
                      className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg transition-colors ${
                        isMatch
                          ? 'bg-[#1D4ED8]/10 text-[#1D4ED8]'
                          : 'bg-slate-50/80 text-slate-800'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="text-xs font-mono tabular-nums text-slate-400 w-7 shrink-0">
                          {member.id}
                        </span>
                        <span className="text-base font-medium truncate">{member.name}</span>
                      </div>

                      {groups.length > 1 && (
                        <select
                          aria-label={`調整 ${member.name} 的組別`}
                          value={groupIdx}
                          onChange={(e) =>
                            onMoveMember(groupIdx, memberIdx, Number(e.target.value))
                          }
                          className="text-xs text-slate-500 bg-transparent border border-transparent hover:border-slate-200 focus:border-[#1D4ED8] rounded-md px-1.5 py-1 outline-none cursor-pointer max-w-[96px]"
                        >
                          {groups.map((target, tIdx) => (
                            <option key={`${target.groupName}-${tIdx}`} value={tIdx}>
                              {target.groupName}
                            </option>
                          ))}
                        </select>
                      )}
                    </li>
                  );
                })}
              </ul>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
