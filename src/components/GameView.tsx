import { useEffect, useMemo, useState } from 'react';
import {
  FastForward,
  RotateCcw,
  Shuffle,
  Volume2,
  VolumeX,
  ArrowRight,
  AlertCircle,
} from 'lucide-react';
import type { GameMode, GroupResult, Student } from '../types';
import type { AllocationPlan } from '../utils/grouping';
import { RouletteCanvas } from './RouletteCanvas';
import { LadderCanvas } from './LadderCanvas';
import { playChime } from '../utils/sound';

interface GameViewProps {
  students: Student[];
  plan: AllocationPlan;
  groups: GroupResult[];
  gameMode: GameMode;
  muted: boolean;
  onChangeGameMode: (mode: GameMode) => void;
  onToggleMute: () => void;
  onAssignOne: (student: Student, groupName: string) => void;
  onAssignAllPairs: (pairs: { student: Student; groupName: string }[]) => void;
  onInstantResult: () => void;
  onRequestReset: () => void;
  onGoToSetup: () => void;
  onGoToResults: () => void;
}

export function GameView({
  students,
  plan,
  groups,
  gameMode,
  muted,
  onChangeGameMode,
  onToggleMute,
  onAssignOne,
  onAssignAllPairs,
  onInstantResult,
  onRequestReset,
  onGoToSetup,
  onGoToResults,
}: GameViewProps) {
  const [autoRun, setAutoRun] = useState(false);

  const assignedIds = useMemo(() => {
    const set = new Set<string>();
    for (const g of groups) {
      for (const m of g.members) {
        set.add(`${m.id}::${m.name}`);
      }
    }
    return set;
  }, [groups]);

  const remainingStudents = useMemo(
    () => students.filter((s) => !assignedIds.has(`${s.id}::${s.name}`)),
    [students, assignedIds]
  );

  const drawnCount = students.length - remainingStudents.length;

  const nextGroup = useMemo(() => {
    return groups.find((g) => g.members.length < g.targetSize) || null;
  }, [groups]);

  const groupSlots = useMemo(() => {
    const slots: string[] = [];
    for (const target of plan.targets) {
      for (let i = 0; i < target.targetSize; i++) {
        slots.push(target.groupName);
      }
    }
    return slots;
  }, [plan.targets]);

  useEffect(() => {
    if (gameMode !== 'roulette' || remainingStudents.length === 0) {
      setAutoRun(false);
    }
  }, [gameMode, remainingStudents.length]);

  if (!plan.valid) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center max-w-xl mx-auto">
        <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center mx-auto mb-4">
          <AlertCircle className="w-6 h-6" />
        </div>
        <h1 className="text-xl font-semibold text-slate-900 mb-2">請先完成人數配置</h1>
        <p className="text-sm text-slate-600 mb-6 leading-relaxed">
          {plan.errorMessage || '目前名單與分組人數尚未對齊，無法開始抽籤。'}
        </p>
        <button
          type="button"
          onClick={onGoToSetup}
          className="px-5 py-2.5 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-xl transition-colors cursor-pointer"
        >
          返回名冊設定
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 mb-1">
            步驟 2 · 互動抽籤舞台
          </p>
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900">
              趣味抽籤
            </h1>
            <p className="text-sm font-mono tabular-nums text-slate-600">
              已抽 <strong className="text-slate-900">{drawnCount}</strong> / {students.length} 人
              <span className="mx-2 text-slate-300">·</span>
              剩餘 <strong className="text-[#1D4ED8]">{remainingStudents.length}</strong> 人
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl">
            <button
              type="button"
              onClick={() => onChangeGameMode('roulette')}
              className={`px-3.5 py-2 text-xs md:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                gameMode === 'roulette'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              幸運輪盤
            </button>
            <button
              type="button"
              onClick={() => onChangeGameMode('ladder')}
              className={`px-3.5 py-2 text-xs md:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                gameMode === 'ladder'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              爬梯子
            </button>
            <button
              type="button"
              onClick={() => onChangeGameMode('instant')}
              className={`px-3.5 py-2 text-xs md:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                gameMode === 'instant'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              直接抽籤
            </button>
          </div>

          <button
            type="button"
            onClick={onToggleMute}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            aria-label={muted ? '開啟音效' : '靜音'}
          >
            {muted ? <VolumeX className="w-4 h-4 text-slate-500" /> : <Volume2 className="w-4 h-4 text-[#1D4ED8]" />}
            {muted ? '已靜音' : '音效開'}
          </button>

          <button
            type="button"
            onClick={() => {
              setAutoRun(false);
              playChime(muted);
              onInstantResult();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FastForward className="w-4 h-4" />
            直接看結果
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <section className="xl:col-span-8 bg-white border border-slate-200/90 rounded-2xl p-5 md:p-7">
          {gameMode === 'roulette' && (
            <div className="space-y-4">
              <RouletteCanvas
                remainingStudents={remainingStudents}
                nextGroupName={nextGroup?.groupName ?? null}
                muted={muted}
                disabled={remainingStudents.length === 0}
                autoRun={autoRun}
                onSpinComplete={(student) => {
                  if (nextGroup) onAssignOne(student, nextGroup.groupName);
                }}
                onCancelAutoRun={() => setAutoRun(false)}
              />

              {remainingStudents.length > 0 && (
                <div className="flex items-center justify-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setAutoRun((prev) => !prev)}
                    className={`px-4 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                      autoRun
                        ? 'bg-amber-50 border-amber-300 text-amber-800'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {autoRun ? '停止連續抽籤' : '連續自動抽完'}
                  </button>
                  <button
                    type="button"
                    onClick={onRequestReset}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    重抽
                  </button>
                </div>
              )}
            </div>
          )}

          {gameMode === 'ladder' && (
            <LadderCanvas
              students={students}
              groupSlots={groupSlots}
              muted={muted}
              onAssignPair={(student, groupName) => onAssignOne(student, groupName)}
              onAssignAll={(pairs) => onAssignAllPairs(pairs)}
              onSwitchToRoulette={() => onChangeGameMode('roulette')}
              onSwitchToInstant={() => {
                onChangeGameMode('instant');
                playChime(muted);
                onInstantResult();
              }}
            />
          )}

          {gameMode === 'instant' && (
            <div className="py-16 text-center space-y-5 max-w-md mx-auto">
              <div className="w-14 h-14 rounded-2xl bg-slate-100 text-[#1D4ED8] flex items-center justify-center mx-auto">
                <Shuffle className="w-7 h-7" />
              </div>
              <div>
                <h2 className="text-xl font-semibold text-slate-900 mb-1.5">
                  快速隨機分組
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  不播放動畫，直接依目前設定的人數規則，將 {students.length} 位學生隨機分配至 {plan.targets.length} 個組別。
                </p>
              </div>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    playChime(muted);
                    onInstantResult();
                  }}
                  className="w-full sm:w-auto px-6 py-3 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-xl transition-colors cursor-pointer"
                >
                  立即完成分組
                </button>
                {drawnCount > 0 && (
                  <button
                    type="button"
                    onClick={onGoToResults}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-5 py-3 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
                  >
                    查看分組名單
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          )}
        </section>

        <aside className="xl:col-span-4 bg-white border border-slate-200/90 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-base font-semibold text-slate-900">即時分組進度</h2>
            <button
              type="button"
              onClick={onRequestReset}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-red-600 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              重置
            </button>
          </div>

          <div className="max-h-[500px] overflow-y-auto pr-1 space-y-3">
            {groups.map((group) => {
              const isCurrent = nextGroup?.groupName === group.groupName && gameMode === 'roulette';
              const isFull = group.members.length >= group.targetSize;
              return (
                <div
                  key={group.groupName}
                  className={`p-3.5 rounded-xl border transition-colors ${
                    isCurrent
                      ? 'border-[#1D4ED8] bg-[#1D4ED8]/[0.03]'
                      : 'border-slate-100 bg-slate-50/60'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-semibold text-slate-900">
                      {group.groupName}
                    </span>
                    <span
                      className={`text-xs font-mono tabular-nums font-medium ${
                        isFull ? 'text-emerald-700' : 'text-slate-500'
                      }`}
                    >
                      {group.members.length} / {group.targetSize} 人
                    </span>
                  </div>
                  {group.members.length === 0 ? (
                    <p className="text-xs text-slate-400">等待抽籤加入…</p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {group.members.map((m, idx) => (
                        <span
                          key={`${m.id}-${idx}`}
                          className="inline-flex items-center gap-1 px-2 py-1 text-xs bg-white border border-slate-200/80 rounded-md text-slate-800"
                        >
                          <span className="font-mono tabular-nums text-slate-400">{m.id}</span>
                          <span>{m.name}</span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {remainingStudents.length === 0 && drawnCount > 0 && (
            <button
              type="button"
              onClick={onGoToResults}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl transition-colors cursor-pointer"
            >
              抽籤完成，檢視完整名單
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </aside>
      </div>
    </div>
  );
}
