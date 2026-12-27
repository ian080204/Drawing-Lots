import { useEffect, useMemo, useState } from 'react';
import { Link2Off, Search, WifiOff, ArrowLeft } from 'lucide-react';
import { fetchShareSnapshot } from '../firebase';
import type { GroupResult, ShareSnapshot } from '../types';

interface StudentReadOnlyViewProps {
  shareCode?: string;
  previewData?: {
    title: string;
    groups: GroupResult[];
    shareCode?: string;
  };
  onExitPreview?: () => void;
}

export function StudentReadOnlyView({
  shareCode,
  previewData,
  onExitPreview,
}: StudentReadOnlyViewProps) {
  const [loading, setLoading] = useState(!previewData);
  const [networkError, setNetworkError] = useState(false);
  const [snapshot, setSnapshot] = useState<ShareSnapshot | null>(null);
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (previewData) {
      setLoading(false);
      return;
    }
    if (!shareCode) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setNetworkError(false);

    fetchShareSnapshot(shareCode)
      .then((data) => {
        if (cancelled) return;
        setSnapshot(data);
        setLoading(false);
      })
      .catch((error) => {
        if (cancelled) return;
        console.error('Student share fetch failed:', error);
        setNetworkError(true);
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [shareCode, previewData]);

  const activeTitle = previewData ? previewData.title : snapshot?.title ?? '';
  const activeGroups = previewData ? previewData.groups : snapshot?.groups ?? [];
  const totalStudents = activeGroups.reduce((sum, g) => sum + g.members.length, 0);
  const q = search.trim().toLowerCase();

  const matches = useMemo(() => {
    if (!q) return [];
    const found: { groupName: string; id: string; name: string }[] = [];
    for (const g of activeGroups) {
      for (const m of g.members) {
        if (m.name.toLowerCase().includes(q) || m.id.toLowerCase().includes(q)) {
          found.push({ groupName: g.groupName, id: m.id, name: m.name });
        }
      }
    }
    return found;
  }, [activeGroups, q]);

  const isInvalidOrRevoked = !previewData && (!snapshot || snapshot.status !== 'active');

  return (
    <div className="min-h-screen bg-[#F6F6F3] text-[#14171F]">
      {/* Minimal Student Header */}
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-xs border-b border-slate-200">
        <div className="max-w-3xl mx-auto px-4 py-3.5 flex items-center justify-between gap-4">
          <span className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            分組抽籤室
          </span>
          {onExitPreview ? (
            <button
              type="button"
              onClick={onExitPreview}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              返回老師畫面
            </button>
          ) : (
            <span className="text-xs text-slate-500 whitespace-nowrap shrink-0">
              學生唯讀檢視
            </span>
          )}
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-6 md:py-10 space-y-6">
        {loading ? (
          <div className="py-20 text-center space-y-3">
            <div className="w-8 h-8 border-2 border-[#1D4ED8] border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-sm text-slate-500">正在載入最新分組名單…</p>
          </div>
        ) : networkError ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-4">
            <div className="w-12 h-12 rounded-xl bg-red-50 text-red-700 flex items-center justify-center mx-auto">
              <WifiOff className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-bold text-slate-900">無法讀取分組名單</h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              目前連不上網路或伺服器暫時無法回應，請確認網路連線後重新整理頁面。
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-xl transition-colors cursor-pointer"
            >
              重新整理
            </button>
          </div>
        ) : isInvalidOrRevoked ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 md:p-10 text-center space-y-4">
            <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center mx-auto">
              <Link2Off className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-bold text-slate-900">
              此連結已失效，請向老師確認最新名單
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed max-w-sm mx-auto">
              老師可能已更換新的分享網址，或已停止分享此份分組紀錄。
            </p>
          </div>
        ) : (
          <>
            <div className="space-y-1.5">
              {previewData && (
                <p className="text-xs font-medium text-[#1D4ED8]">
                  手機檢視預覽模式（學生開啟分享網址時看到的唯讀畫面）
                </p>
              )}
              <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900">
                {activeTitle || '課堂分組名單'}
              </h1>
              <p className="text-sm text-slate-500 tabular-nums">
                共 {activeGroups.length} 組
                <span className="mx-2 text-slate-300">·</span>
                {totalStudents} 人
              </p>
            </div>

            {/* Mobile-friendly search box */}
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="輸入自己的姓名或座號快速查詢組別"
                className="w-full min-h-[46px] pl-10 pr-4 py-3 text-base bg-white border border-slate-200 rounded-xl focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15 outline-none"
              />
            </div>

            {/* Direct search result callout */}
            {q.length > 0 && (
              <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2">
                {matches.length === 0 ? (
                  <p className="text-sm text-slate-500 text-center py-2">
                    找不到符合「{search}」的姓名或座號
                  </p>
                ) : (
                  <>
                    <p className="text-xs font-medium text-slate-500">
                      找到 {matches.length} 筆結果
                    </p>
                    {matches.map((item, idx) => (
                      <div
                        key={`${item.id}-${idx}`}
                        className="flex items-center justify-between px-3.5 py-2.5 bg-[#1D4ED8]/[0.06] rounded-xl"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="text-xs font-mono tabular-nums text-slate-500">
                            {item.id}
                          </span>
                          <span className="text-base font-semibold text-slate-900">
                            {item.name}
                          </span>
                        </div>
                        <span className="text-sm font-bold text-[#1D4ED8]">
                          {item.groupName}
                        </span>
                      </div>
                    ))}
                  </>
                )}
              </div>
            )}

            {/* Read-only group list */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {activeGroups.map((group, idx) => (
                <section
                  key={`${group.groupName}-${idx}`}
                  className="bg-white border border-slate-200/90 rounded-2xl p-4 md:p-5"
                >
                  <div className="flex items-baseline justify-between gap-2 pb-2.5 mb-2.5 border-b border-slate-100">
                    <h2 className="text-lg font-bold text-slate-900">{group.groupName}</h2>
                    <span className="text-xs font-mono tabular-nums text-slate-500">
                      {group.members.length} 人
                    </span>
                  </div>
                  <ul className="space-y-1.5">
                    {group.members.map((member, mIdx) => {
                      const highlighted =
                        q.length > 0 &&
                        (member.name.toLowerCase().includes(q) ||
                          member.id.toLowerCase().includes(q));
                      return (
                        <li
                          key={`${member.id}-${mIdx}`}
                          className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm ${
                            highlighted
                              ? 'bg-[#1D4ED8]/10 text-[#1D4ED8] font-semibold'
                              : 'text-slate-800'
                          }`}
                        >
                          <span className="text-xs font-mono tabular-nums text-slate-400 w-7 shrink-0">
                            {member.id}
                          </span>
                          <span>{member.name}</span>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
