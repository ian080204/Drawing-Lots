import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Play, Shuffle, Users } from 'lucide-react';
import type { Student } from '../types';
import { playChime, playStep } from '../utils/sound';
import { shuffleArray } from '../utils/grouping';

const LANE_COLORS = [
  '#1D4ED8',
  '#0284C7',
  '#059669',
  '#D97706',
  '#4F46E5',
  '#0F766E',
  '#DC2626',
  '#475569',
];

interface Rung {
  col: number;
  level: number;
}

interface LadderCanvasProps {
  students: Student[];
  groupSlots: string[];
  muted: boolean;
  onAssignPair: (student: Student, groupName: string) => void;
  onAssignAll: (pairs: { student: Student; groupName: string }[]) => void;
  onSwitchToRoulette: () => void;
  onSwitchToInstant: () => void;
}

const LEVELS = 10;

function generateRungs(colCount: number): Rung[] {
  const rungs: Rung[] = [];
  if (colCount < 2) return rungs;
  for (let level = 0; level < LEVELS; level++) {
    let col = 0;
    while (col < colCount - 1) {
      if (Math.random() < 0.45) {
        rungs.push({ col, level });
        col += 2;
      } else {
        col += 1;
      }
    }
  }
  if (rungs.length === 0) {
    rungs.push({ col: 0, level: Math.floor(LEVELS / 2) });
  }
  return rungs;
}

function traceLane(startCol: number, rungs: Rung[]): { path: { col: number; yNorm: number }[]; endCol: number } {
  const sorted = [...rungs].sort((a, b) => a.level - b.level);
  const path: { col: number; yNorm: number }[] = [{ col: startCol, yNorm: 0 }];
  let col = startCol;

  for (let level = 0; level < LEVELS; level++) {
    const yNorm = (level + 1) / (LEVELS + 1);
    const rungRight = sorted.find((r) => r.level === level && r.col === col);
    const rungLeft = sorted.find((r) => r.level === level && r.col === col - 1);
    if (rungRight) {
      path.push({ col, yNorm });
      col += 1;
      path.push({ col, yNorm });
    } else if (rungLeft) {
      path.push({ col, yNorm });
      col -= 1;
      path.push({ col, yNorm });
    }
  }

  path.push({ col, yNorm: 1 });
  return { path, endCol: col };
}

export function LadderCanvas({
  students,
  groupSlots,
  muted,
  onAssignPair,
  onAssignAll,
  onSwitchToRoulette,
  onSwitchToInstant,
}: LadderCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const [seed, setSeed] = useState(0);
  const [revealedCols, setRevealedCols] = useState<Set<number>>(new Set());
  const [animating, setAnimating] = useState(false);
  const [lastResult, setLastResult] = useState<{ student: Student; groupName: string } | null>(null);

  const count = students.length;

  const { rungs, shuffledSlots, traces } = useMemo(() => {
    const r = generateRungs(count);
    const slots = shuffleArray(groupSlots);
    const t = students.map((_, i) => traceLane(i, r));
    return { rungs: r, shuffledSlots: slots, traces: t };
  }, [count, seed, groupSlots.join('|')]);

  const laneSpacing = count <= 10 ? 78 : count <= 20 ? 58 : count <= 30 ? 46 : 38;
  const padX = 48;
  const padTop = 58;
  const padBottom = 64;
  const ladderHeight = 310;
  const canvasWidth = Math.max(540, padX * 2 + Math.max(1, count - 1) * laneSpacing);
  const canvasHeight = padTop + ladderHeight + padBottom;

  const getColX = (col: number) => {
    if (count <= 1) return canvasWidth / 2;
    const usable = canvasWidth - padX * 2;
    return padX + (col * usable) / (count - 1);
  };

  const getY = (yNorm: number) => padTop + yNorm * ladderHeight;

  const drawScene = (activePaths: { col: number; progress: number; color: string }[]) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = canvasWidth * dpr;
    canvas.height = canvasHeight * dpr;
    canvas.style.width = `${canvasWidth}px`;
    canvas.style.height = `${canvasHeight}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, canvasWidth, canvasHeight);

    ctx.lineCap = 'round';
    for (let i = 0; i < count; i++) {
      const x = getColX(i);
      ctx.beginPath();
      ctx.moveTo(x, padTop);
      ctx.lineTo(x, padTop + ladderHeight);
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    for (const rung of rungs) {
      const y = getY((rung.level + 1) / (LEVELS + 1));
      ctx.beginPath();
      ctx.moveTo(getColX(rung.col), y);
      ctx.lineTo(getColX(rung.col + 1), y);
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    const drawTrace = (colIndex: number, progress: number, color: string, width: number) => {
      const trace = traces[colIndex];
      if (!trace) return;
      const pts = trace.path.map((p) => ({ x: getColX(p.col), y: getY(p.yNorm) }));
      let totalLen = 0;
      const segLens: number[] = [];
      for (let i = 1; i < pts.length; i++) {
        const len = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
        segLens.push(len);
        totalLen += len;
      }
      const targetLen = totalLen * progress;

      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      let acc = 0;
      let head = pts[0];
      for (let i = 1; i < pts.length; i++) {
        const len = segLens[i - 1];
        if (acc + len <= targetLen) {
          ctx.lineTo(pts[i].x, pts[i].y);
          acc += len;
          head = pts[i];
        } else {
          const remain = targetLen - acc;
          const ratio = len > 0 ? remain / len : 0;
          const nx = pts[i - 1].x + (pts[i].x - pts[i - 1].x) * ratio;
          const ny = pts[i - 1].y + (pts[i].y - pts[i - 1].y) * ratio;
          ctx.lineTo(nx, ny);
          head = { x: nx, y: ny };
          break;
        }
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineJoin = 'round';
      ctx.stroke();

      if (progress < 1 && progress > 0) {
        ctx.beginPath();
        ctx.arc(head.x, head.y, 6, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#FFFFFF';
        ctx.stroke();
      }
    };

    revealedCols.forEach((colIdx) => {
      if (!activePaths.some((p) => p.col === colIdx)) {
        drawTrace(colIdx, 1, LANE_COLORS[colIdx % LANE_COLORS.length] + '55', 3);
      }
    });

    activePaths.forEach((ap) => {
      drawTrace(ap.col, ap.progress, ap.color, 4.5);
    });

    students.forEach((s, i) => {
      const x = getColX(i);
      const isDone = revealedCols.has(i);
      ctx.beginPath();
      ctx.arc(x, padTop - 6, 7, 0, Math.PI * 2);
      ctx.fillStyle = isDone ? LANE_COLORS[i % LANE_COLORS.length] : '#0F172A';
      ctx.fill();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillStyle = isDone ? '#64748B' : '#0F172A';
      ctx.font = count > 20 ? '600 10px "JetBrains Mono", "Noto Sans TC", monospace' : '600 12px "Plus Jakarta Sans", "Noto Sans TC", sans-serif';
      const label = count > 18 ? s.id : s.name.length > 4 ? s.name.slice(0, 4) : s.name;
      ctx.fillText(label, x, padTop - 18);
      if (count <= 18) {
        ctx.fillStyle = '#64748B';
        ctx.font = '500 10px "JetBrains Mono", monospace';
        ctx.fillText(s.id, x, padTop - 34);
      }
    });

    shuffledSlots.forEach((groupName, i) => {
      const x = getColX(i);
      ctx.beginPath();
      ctx.arc(x, padTop + ladderHeight + 6, 7, 0, Math.PI * 2);
      ctx.fillStyle = '#1D4ED8';
      ctx.fill();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillStyle = '#0F172A';
      ctx.font = count > 20 ? '600 10px "Noto Sans TC", sans-serif' : '600 12px "Noto Sans TC", sans-serif';
      const short = groupName.replace('第 ', '').replace(' 組', '組');
      ctx.fillText(count > 16 ? short.slice(0, 4) : groupName.slice(0, 6), x, padTop + ladderHeight + 18);
    });
  };

  useEffect(() => {
    setRevealedCols(new Set());
    setLastResult(null);
  }, [seed, count]);

  useEffect(() => {
    drawScene([]);
  }, [rungs, revealedCols, students, shuffledSlots]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const runSingleLane = (colIndex: number) => {
    if (animating || revealedCols.has(colIndex) || colIndex < 0 || colIndex >= count) return;
    const student = students[colIndex];
    const targetGroup = shuffledSlots[traces[colIndex].endCol];
    const color = LANE_COLORS[colIndex % LANE_COLORS.length];

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setRevealedCols((prev) => new Set(prev).add(colIndex));
      setLastResult({ student, groupName: targetGroup });
      playChime(muted);
      onAssignPair(student, targetGroup);
      return;
    }

    setAnimating(true);
    const startTime = performance.now();
    const duration = 1600;
    let stepTick = 0;

    const frame = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      drawScene([{ col: colIndex, progress: t, color }]);
      const currentTick = Math.floor(t * 7);
      if (currentTick > stepTick && t < 0.96) {
        stepTick = currentTick;
        playStep(muted, currentTick);
      }
      if (t < 1) {
        rafRef.current = requestAnimationFrame(frame);
      } else {
        rafRef.current = null;
        setAnimating(false);
        setRevealedCols((prev) => new Set(prev).add(colIndex));
        setLastResult({ student, groupName: targetGroup });
        playChime(muted);
        onAssignPair(student, targetGroup);
      }
    };

    rafRef.current = requestAnimationFrame(frame);
  };

  const runRandomSingle = () => {
    const remaining = students.map((_, i) => i).filter((i) => !revealedCols.has(i));
    if (remaining.length === 0) return;
    const pick = remaining[Math.floor(Math.random() * remaining.length)];
    runSingleLane(pick);
  };

  const runAll = () => {
    if (animating || count === 0) return;
    const remaining = students.map((_, i) => i).filter((i) => !revealedCols.has(i));
    if (remaining.length === 0) return;

    const allPairs = students.map((student, i) => ({
      student,
      groupName: shuffledSlots[traces[i].endCol],
    }));

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setRevealedCols(new Set(students.map((_, i) => i)));
      playChime(muted);
      onAssignAll(allPairs);
      return;
    }

    setAnimating(true);
    const startTime = performance.now();
    const duration = 2200;

    const frame = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      drawScene(
        remaining.map((col) => ({
          col,
          progress: t,
          color: LANE_COLORS[col % LANE_COLORS.length],
        }))
      );
      if (t < 1) {
        rafRef.current = requestAnimationFrame(frame);
      } else {
        rafRef.current = null;
        setAnimating(false);
        setRevealedCols(new Set(students.map((_, i) => i)));
        playChime(muted);
        onAssignAll(allPairs);
      }
    };

    rafRef.current = requestAnimationFrame(frame);
  };

  const remainingCount = count - revealedCols.size;

  return (
    <div className="space-y-4">
      {count > 30 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-900">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <p className="text-sm leading-relaxed">
              目前共有 <strong className="font-mono tabular-nums">{count}</strong> 人，超過 30 人時爬梯子畫面可能會擠在一起，建議改用「輪盤」或「直接分組」。
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0 pl-7 sm:pl-0">
            <button
              type="button"
              onClick={onSwitchToRoulette}
              className="px-3 py-1.5 text-xs font-medium bg-white border border-amber-300 hover:bg-amber-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              改用輪盤
            </button>
            <button
              type="button"
              onClick={onSwitchToInstant}
              className="px-3 py-1.5 text-xs font-medium bg-amber-700 text-white hover:bg-amber-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              直接分組
            </button>
          </div>
        </div>
      )}

      <div className="overflow-x-auto bg-slate-50/70 border border-slate-200 rounded-xl p-4">
        <canvas ref={canvasRef} className="block mx-auto" />
      </div>

      <div className="min-h-[48px] flex items-center justify-center">
        {lastResult ? (
          <div className="w-full max-w-md px-5 py-2.5 bg-emerald-50 border border-emerald-200 rounded-xl text-center">
            <span className="text-sm font-semibold text-slate-900">
              <span className="font-mono tabular-nums mr-1.5 text-emerald-700">
                {lastResult.student.id}
              </span>
              {lastResult.student.name}
              <span className="mx-2 text-slate-300">→</span>
              <span className="text-[#1D4ED8]">{lastResult.groupName}</span>
            </span>
          </div>
        ) : (
          <p className="text-sm text-slate-500">
            {remainingCount === 0
              ? '所有梯子路線已揭曉完成'
              : `尚有 ${remainingCount} 條路線未揭曉，點擊下方按鈕開始`}
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          disabled={animating || remainingCount === 0}
          onClick={runRandomSingle}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:bg-slate-300 disabled:cursor-not-allowed rounded-xl transition-colors cursor-pointer"
        >
          <Play className="w-4 h-4" />
          隨機走一條
        </button>
        <button
          type="button"
          disabled={animating || remainingCount === 0}
          onClick={runAll}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 disabled:cursor-not-allowed rounded-xl transition-colors cursor-pointer"
        >
          <Users className="w-4 h-4" />
          全部同時出發
        </button>
        <button
          type="button"
          disabled={animating}
          onClick={() => setSeed((s) => s + 1)}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 disabled:opacity-50 rounded-xl transition-colors cursor-pointer"
        >
          <Shuffle className="w-4 h-4" />
          重洗橫槓
        </button>
      </div>
    </div>
  );
}
