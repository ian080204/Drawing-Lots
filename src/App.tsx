import { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { AlertCircle, CheckCircle2, Download, Info } from 'lucide-react';
import { auth, loadTeacherActiveShareCode } from './firebase';
import { DEFAULT_CUSTOM_GROUPS, DEFAULT_STUDENTS } from './data/defaultRoster';
import type {
  AppTab,
  GameMode,
  GroupDefinition,
  GroupResult,
  GroupingMode,
  GroupingState,
  Student,
} from './types';
import {
  assignStudentsRandomly,
  computeAllocationPlan,
  createEmptyGroups,
} from './utils/grouping';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ConfirmModal } from './components/ConfirmModal';
import { RosterSetupView } from './components/RosterSetupView';
import { GameView } from './components/GameView';
import { ResultsView } from './components/ResultsView';
import { ShareView } from './components/ShareView';
import { ExcelExportModal } from './components/ExcelExportModal';
import { StudentReadOnlyView } from './components/StudentReadOnlyView';

const STORAGE_KEY = 'groupdraw_studio_state_v2';

interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'error' | 'info';
}

interface ConfirmDialogState {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  tone: 'danger' | 'primary';
  action: (() => void | Promise<void>) | null;
}

const DEFAULT_STATE: GroupingState = {
  title: '第 1 次分組',
  mode: 'even',
  evenGroupCount: 4,
  customGroups: DEFAULT_CUSTOM_GROUPS,
  students: DEFAULT_STUDENTS,
  groups: [],
  extraColumns: ['報告題目', '備註'],
  lastGroupedAt: null,
};

function loadInitialState(): GroupingState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<GroupingState>;
    return {
      title: typeof parsed.title === 'string' && parsed.title.trim() ? parsed.title : DEFAULT_STATE.title,
      mode: parsed.mode === 'custom' ? 'custom' : 'even',
      evenGroupCount:
        typeof parsed.evenGroupCount === 'number' && parsed.evenGroupCount >= 1
          ? Math.min(60, Math.floor(parsed.evenGroupCount))
          : 4,
      customGroups:
        Array.isArray(parsed.customGroups) && parsed.customGroups.length > 0
          ? parsed.customGroups
          : DEFAULT_CUSTOM_GROUPS,
      students: Array.isArray(parsed.students) ? parsed.students : DEFAULT_STUDENTS,
      groups: Array.isArray(parsed.groups) ? parsed.groups : [],
      extraColumns: Array.isArray(parsed.extraColumns) ? parsed.extraColumns : DEFAULT_STATE.extraColumns,
      lastGroupedAt: typeof parsed.lastGroupedAt === 'string' ? parsed.lastGroupedAt : null,
    };
  } catch {
    return DEFAULT_STATE;
  }
}

function formatTimeLabel(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function AppContent() {
  const urlShareCode = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('share');
    return code ? code.trim() : null;
  }, []);

  const [state, setState] = useState<GroupingState>(() => loadInitialState());
  const [activeTab, setActiveTab] = useState<AppTab>('setup');
  const [gameMode, setGameMode] = useState<GameMode>('roulette');
  const [muted, setMuted] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [previewStudentOpen, setPreviewStudentOpen] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [activeShareCode, setActiveShareCode] = useState<string | null>(null);

  const [confirmState, setConfirmState] = useState<ConfirmDialogState>({
    open: false,
    title: '',
    description: '',
    confirmLabel: '確定',
    tone: 'primary',
    action: null,
  });

  const notify = (text: string, tone: 'success' | 'error' | 'info' = 'info') => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ id: Date.now(), text, tone });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3200);
  };

  useEffect(() => {
    if (urlShareCode) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state, urlShareCode]);

  useEffect(() => {
    if (urlShareCode) return;
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      if (currentUser) {
        loadTeacherActiveShareCode(currentUser.uid)
          .then((code) => {
            setActiveShareCode(code);
          })
          .catch(() => {
            // Keep null on error
          });
      } else {
        setActiveShareCode(null);
      }
    });
    return unsubscribe;
  }, [urlShareCode]);

  const plan = useMemo(
    () =>
      computeAllocationPlan(
        state.students.length,
        state.mode,
        state.evenGroupCount,
        state.customGroups
      ),
    [state.students.length, state.mode, state.evenGroupCount, state.customGroups]
  );

  const hasAssignedMembers = state.groups.some((g) => g.members.length > 0);

  // If student opened a share URL directly, render strictly read-only student view
  if (urlShareCode) {
    return <StudentReadOnlyView shareCode={urlShareCode} />;
  }

  // Teacher previewing exact mobile student layout
  if (previewStudentOpen) {
    return (
      <StudentReadOnlyView
        previewData={{
          title: state.title,
          groups: state.groups,
          shareCode: activeShareCode ?? undefined,
        }}
        onExitPreview={() => setPreviewStudentOpen(false)}
      />
    );
  }

  const ensureGameSlotsReady = () => {
    if (!plan.valid) return;
    const matchesCurrentTargets =
      state.groups.length === plan.targets.length &&
      state.groups.every(
        (g, idx) =>
          g.groupName === plan.targets[idx].groupName &&
          g.targetSize === plan.targets[idx].targetSize
      );

    if (!matchesCurrentTargets) {
      setState((prev) => ({
        ...prev,
        groups: createEmptyGroups(plan.targets),
      }));
    }
  };

  const performInstantGroup = () => {
    if (!plan.valid) {
      notify(plan.errorMessage || '請先完成人數配置', 'error');
      return;
    }
    const results = assignStudentsRandomly(state.students, plan.targets);
    setState((prev) => ({
      ...prev,
      groups: results,
      lastGroupedAt: formatTimeLabel(),
    }));
    notify(`已完成隨機分組（共 ${results.length} 組 · ${state.students.length} 人）`, 'success');
    setActiveTab('results');
  };

  const handleInstantGroupWithGuard = () => {
    if (hasAssignedMembers) {
      setConfirmState({
        open: true,
        title: '確定要重新分組嗎？',
        description: '目前已有分組結果，重新分組會覆蓋現有的各組成員分配。',
        confirmLabel: '確定重新分組',
        tone: 'primary',
        action: () => performInstantGroup(),
      });
      return;
    }
    performInstantGroup();
  };

  const handleGoToGame = () => {
    if (!plan.valid) {
      notify(plan.errorMessage || '請先完成人數配置', 'error');
      return;
    }
    ensureGameSlotsReady();
    setActiveTab('game');
  };

  const handleAssignOne = (student: Student, groupName: string) => {
    setState((prev) => {
      const nextGroups = prev.groups.map((g) => {
        if (g.groupName !== groupName) return g;
        if (g.members.some((m) => m.id === student.id && m.name === student.name)) {
          return g;
        }
        return { ...g, members: [...g.members, student] };
      });
      return {
        ...prev,
        groups: nextGroups,
        lastGroupedAt: formatTimeLabel(),
      };
    });
  };

  const handleAssignAllPairs = (pairs: { student: Student; groupName: string }[]) => {
    const grouped = createEmptyGroups(plan.targets);
    for (const pair of pairs) {
      const target = grouped.find((g) => g.groupName === pair.groupName);
      if (target) {
        target.members.push(pair.student);
      }
    }
    setState((prev) => ({
      ...prev,
      groups: grouped,
      lastGroupedAt: formatTimeLabel(),
    }));
    notify(`已完成抽籤分配（共 ${grouped.length} 組）`, 'success');
  };

  const handleResetGameSlots = () => {
    setConfirmState({
      open: true,
      title: '確定要重置抽籤進度嗎？',
      description: '已抽出的成員分配將會清空，回到尚未抽籤狀態（學生名單會保留）。',
      confirmLabel: '確定重置',
      tone: 'danger',
      action: () => {
        setState((prev) => ({
          ...prev,
          groups: createEmptyGroups(plan.targets),
          lastGroupedAt: null,
        }));
        notify('已重置抽籤進度', 'info');
      },
    });
  };

  const handleClearAll = () => {
    setConfirmState({
      open: true,
      title: '確定要清空所有名單與結果嗎？',
      description: '此操作將清空目前的學生名單與分組紀錄，避免誤按請再次確認。',
      confirmLabel: '確定清空',
      tone: 'danger',
      action: () => {
        setState((prev) => ({
          ...prev,
          students: [],
          groups: [],
          lastGroupedAt: null,
        }));
        notify('已清空名單與分組結果', 'info');
      },
    });
  };

  const handleMoveMember = (fromGroupIdx: number, memberIdx: number, toGroupIdx: number) => {
    if (fromGroupIdx === toGroupIdx) return;
    setState((prev) => {
      const nextGroups: GroupResult[] = prev.groups.map((g) => ({
        ...g,
        members: [...g.members],
      }));
      const [moved] = nextGroups[fromGroupIdx].members.splice(memberIdx, 1);
      if (!moved) return prev;
      nextGroups[toGroupIdx].members.push(moved);
      return {
        ...prev,
        groups: nextGroups,
        lastGroupedAt: formatTimeLabel(),
      };
    });
    notify('已手動調整成員組別', 'info');
  };

  const navItems: { id: AppTab; label: string }[] = [
    { id: 'setup', label: '名冊設定' },
    { id: 'game', label: '趣味抽籤' },
    { id: 'results', label: '分組結果' },
    { id: 'share', label: '分享連結' },
  ];

  const handleNavClick = (tab: AppTab) => {
    if (tab === 'game' && plan.valid) {
      ensureGameSlotsReady();
    }
    setActiveTab(tab);
  };

  return (
    <div className="min-h-screen bg-[#F6F6F3] text-[#14171F] flex flex-col">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-slate-200/90">
        <div className="max-w-7xl mx-auto px-4 md:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('setup')}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            分組抽籤室
          </button>

          {/* Zone 2: 4 concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-7" aria-label="主要功能選單">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  className={`relative py-5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active ? 'text-[#1D4ED8]' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#1D4ED8] rounded-full" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single primary action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setExportOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              匯出 Excel
            </button>
          </div>
        </div>

        {/* Mobile compact tab strip (keeps aggregate height well under 15% cap) */}
        <nav
          className="md:hidden flex items-center justify-around border-t border-slate-100 px-2 h-11 bg-white"
          aria-label="行動版選單"
        >
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer border-b-2 transition-colors ${
                  active
                    ? 'border-[#1D4ED8] text-[#1D4ED8]'
                    : 'border-transparent text-slate-600'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 md:px-8 py-6 md:py-10">
        {activeTab === 'setup' && (
          <RosterSetupView
            title={state.title}
            mode={state.mode}
            evenGroupCount={state.evenGroupCount}
            customGroups={state.customGroups}
            students={state.students}
            plan={plan}
            onChangeTitle={(title) => setState((prev) => ({ ...prev, title }))}
            onChangeMode={(mode: GroupingMode) => setState((prev) => ({ ...prev, mode }))}
            onChangeEvenGroupCount={(evenGroupCount) =>
              setState((prev) => ({ ...prev, evenGroupCount }))
            }
            onChangeCustomGroups={(customGroups: GroupDefinition[]) =>
              setState((prev) => ({ ...prev, customGroups }))
            }
            onChangeStudents={(students: Student[]) =>
              setState((prev) => ({
                ...prev,
                students,
                groups: [],
                lastGroupedAt: null,
              }))
            }
            onInstantGroup={handleInstantGroupWithGuard}
            onGoToGame={handleGoToGame}
            onRequestClearAll={handleClearAll}
            onNotify={notify}
          />
        )}

        {activeTab === 'game' && (
          <GameView
            students={state.students}
            plan={plan}
            groups={
              state.groups.length === plan.targets.length
                ? state.groups
                : createEmptyGroups(plan.targets)
            }
            gameMode={gameMode}
            muted={muted}
            onChangeGameMode={setGameMode}
            onToggleMute={() => setMuted((prev) => !prev)}
            onAssignOne={handleAssignOne}
            onAssignAllPairs={handleAssignAllPairs}
            onInstantResult={performInstantGroup}
            onRequestReset={handleResetGameSlots}
            onGoToSetup={() => setActiveTab('setup')}
            onGoToResults={() => setActiveTab('results')}
          />
        )}

        {activeTab === 'results' && (
          <ResultsView
            title={state.title}
            groups={state.groups}
            lastGroupedAt={state.lastGroupedAt}
            onMoveMember={handleMoveMember}
            onRequestRegroup={handleInstantGroupWithGuard}
            onOpenExport={() => setExportOpen(true)}
            onGoToShare={() => setActiveTab('share')}
            onGoToSetup={() => setActiveTab('setup')}
          />
        )}

        {activeTab === 'share' && (
          <ShareView
            user={user}
            authReady={authReady}
            activeShareCode={activeShareCode}
            title={state.title}
            mode={state.mode}
            students={state.students}
            groups={state.groups}
            extraColumns={state.extraColumns}
            onChangeShareCode={setActiveShareCode}
            onOpenStudentPreview={() => setPreviewStudentOpen(true)}
            onRequestRotateConfirm={(runRotate) => {
              setConfirmState({
                open: true,
                title: '確定要更換分享網址嗎？',
                description:
                  '更換後將產生全新的分享代號與 QR Code，原本的舊網址會立即失效並清除雲端名單。',
                confirmLabel: '確定更換網址',
                tone: 'primary',
                action: runRotate,
              });
            }}
            onRequestRevokeConfirm={(runRevoke) => {
              setConfirmState({
                open: true,
                title: '確定要停用此分享連結嗎？',
                description: '停用後學生將無法再開啟此網址檢視名單。',
                confirmLabel: '確定停用',
                tone: 'danger',
                action: runRevoke,
              });
            }}
            onNotify={notify}
            onGoToSetup={() => setActiveTab('setup')}
          />
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200/80 py-5 px-4 md:px-8 text-center text-xs text-slate-400">
        分組抽籤室 · 草稿自動暫存於本機瀏覽器
      </footer>

      {/* Excel Export Modal */}
      <ExcelExportModal
        open={exportOpen}
        title={state.title}
        groups={state.groups}
        extraColumns={state.extraColumns}
        onChangeExtraColumns={(extraColumns) =>
          setState((prev) => ({ ...prev, extraColumns }))
        }
        onClose={() => setExportOpen(false)}
        onGoToSetup={() => setActiveTab('setup')}
        onNotify={notify}
      />

      {/* Secondary Confirmation Modal */}
      <ConfirmModal
        open={confirmState.open}
        title={confirmState.title}
        description={confirmState.description}
        confirmLabel={confirmState.confirmLabel}
        tone={confirmState.tone}
        onCancel={() => setConfirmState((prev) => ({ ...prev, open: false, action: null }))}
        onConfirm={() => {
          const fn = confirmState.action;
          setConfirmState((prev) => ({ ...prev, open: false, action: null }));
          if (fn) void fn();
        }}
      />

      {/* Non-blocking Toast */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl border shadow-lg text-sm font-medium max-w-sm ${
            toast.tone === 'success'
              ? 'bg-white border-emerald-200 text-emerald-900'
              : toast.tone === 'error'
              ? 'bg-white border-red-200 text-red-900'
              : 'bg-white border-slate-200 text-slate-800'
          }`}
        >
          {toast.tone === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          ) : toast.tone === 'error' ? (
            <AlertCircle className="w-4 h-4 text-red-700 shrink-0" />
          ) : (
            <Info className="w-4 h-4 text-[#1D4ED8] shrink-0" />
          )}
          <span>{toast.text}</span>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
