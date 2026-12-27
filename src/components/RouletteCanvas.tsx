import { useEffect, useRef, useState } from 'react';
import type { Student } from '../types';
import { playChime, playTick } from '../utils/sound';

const WHEEL_COLORS = [
  '#1D4ED8',
  '#0284C7',
  '#059669',
  '#D97706',
  '#334155',
  '#4F46E5',
  '#0F766E',
  '#B45309',
];

interface RouletteCanvasProps {
  remainingStudents: Student[];
  nextGroupName: string | null;
  muted: boolean;
  disabled: boolean;
  autoRun: boolean;
  onSpinComplete: (student: Student) => void;
  onCancelAutoRun: () => void;
}

export function RouletteCanvas({
  remainingStudents,
  nextGroupName,
  muted,
  disabled,
  autoRun,
  onSpinComplete,
  onCancelAutoRun,
}: RouletteCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rotationRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const lastSliceRef = useRef<number>(-1);
  const [isSpinning, setIsSpinning] = useState(false);
  const [lastPicked, setLastPicked] = useState<{ student: Student; groupName: string } | null>(null);

  const drawWheel = (angleOffset: number, list: Student[]) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const size = Math.min(canvas.parentElement?.clientWidth || 460, 480);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    canvas.style.width = `${size}px`;
    canvas.style.height = `${size}px`;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    const cx = size / 2;
    const cy = size / 2;
    const radius = size / 2 - 22;

    if (list.length === 0) {
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fillStyle = '#F1F5F9';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#CBD5E1';
      ctx.stroke();

      ctx.fillStyle = '#475569';
      ctx.font = '600 18px "Plus Jakarta Sans", "Noto Sans TC", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('所有學生均已完成抽籤', cx, cy);
      return;
    }

    const sliceAngle = (Math.PI * 2) / list.length;

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius + 6, 0, Math.PI * 2);
    ctx.fillStyle = '#E2E8F0';
    ctx.fill();
    ctx.restore();

    list.forEach((student, i) => {
      const start = angleOffset + i * sliceAngle;
      const end = start + sliceAngle;

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radius, start, end);
      ctx.closePath();
      ctx.fillStyle = WHEEL_COLORS[i % WHEEL_COLORS.length];
      ctx.fill();
      ctx.lineWidth = list.length > 40 ? 0.8 : 1.5;
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.stroke();

      if (list.length <= 72) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(start + sliceAngle / 2);
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#FFFFFF';
        const fontSize =
          list.length <= 12 ? 15 : list.length <= 24 ? 13 : list.length <= 40 ? 11 : 9;
        ctx.font = `600 ${fontSize}px "Plus Jakarta Sans", "Noto Sans TC", sans-serif`;
        const label = list.length > 28 ? student.id : `${student.id} ${student.name}`;
        ctx.fillText(label.length > 10 ? `${label.slice(0, 9)}…` : label, radius - 14, 0);
        ctx.restore();
      }
    });

    ctx.beginPath();
    ctx.arc(cx, cy, 34, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#0F172A';
    ctx.stroke();

    ctx.fillStyle = '#0F172A';
    ctx.font = '700 13px "JetBrains Mono", "Noto Sans TC", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${list.length}人`, cx, cy);

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx, cy - radius + 12);
    ctx.lineTo(cx - 14, cy - radius - 14);
    ctx.lineTo(cx + 14, cy - radius - 14);
    ctx.closePath();
    ctx.fillStyle = '#DC2626';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#FFFFFF';
    ctx.stroke();
    ctx.restore();
  };

  useEffect(() => {
    drawWheel(rotationRef.current, remainingStudents);
    const handleResize = () => drawWheel(rotationRef.current, remainingStudents);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [remainingStudents]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const triggerSpin = (fastMode = false) => {
    if (isSpinning || disabled || remainingStudents.length === 0 || !nextGroupName) return;

    const list = [...remainingStudents];
    const targetGroup = nextGroupName;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const pickedIndex = Math.floor(Math.random() * list.length);
    const pickedStudent = list[pickedIndex];

    if (prefersReduced) {
      setLastPicked({ student: pickedStudent, groupName: targetGroup });
      playChime(muted);
      onSpinComplete(pickedStudent);
      return;
    }

    setIsSpinning(true);
    const sliceAngle = (Math.PI * 2) / list.length;
    const desiredMod =
      ((-Math.PI / 2 - (pickedIndex + 0.5) * sliceAngle) % (Math.PI * 2) + Math.PI * 2) %
      (Math.PI * 2);
    const currentMod = ((rotationRef.current % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const extraSpins = fastMode ? 2 : 5 + Math.floor(Math.random() * 2);
    const delta =
      extraSpins * Math.PI * 2 +
      ((desiredMod - currentMod + Math.PI * 2) % (Math.PI * 2));

    const startRotation = rotationRef.current;
    const duration = fastMode ? 900 : 3200;
    const startTime = performance.now();
    lastSliceRef.current = -1;

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - t, 4);
      const current = startRotation + delta * eased;
      rotationRef.current = current;
      drawWheel(current, list);

      const pointerRel =
        ((-Math.PI / 2 - current) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
      const activeSlice = Math.floor(pointerRel / sliceAngle) % list.length;
      if (activeSlice !== lastSliceRef.current) {
        lastSliceRef.current = activeSlice;
        playTick(muted, 600 + (1 - t) * 260);
      }

      if (t < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        rafRef.current = null;
        setIsSpinning(false);
        setLastPicked({ student: pickedStudent, groupName: targetGroup });
        playChime(muted);
        onSpinComplete(pickedStudent);
      }
    };

    rafRef.current = requestAnimationFrame(step);
  };

  useEffect(() => {
    if (autoRun && !isSpinning && remainingStudents.length > 0 && nextGroupName && !disabled) {
      const timer = window.setTimeout(() => {
        triggerSpin(true);
      }, 280);
      return () => window.clearTimeout(timer);
    }
    if (autoRun && remainingStudents.length === 0) {
      onCancelAutoRun();
    }
  }, [autoRun, isSpinning, remainingStudents.length, nextGroupName, disabled]);

  return (
    <div className="flex flex-col items-center justify-center space-y-5">
      <div className="w-full max-w-[480px] aspect-square flex items-center justify-center mx-auto">
        <canvas ref={canvasRef} className="block" />
      </div>

      <div className="min-h-[56px] w-full max-w-md flex items-center justify-center">
        {lastPicked ? (
          <div className="w-full px-5 py-3 bg-emerald-50 border border-emerald-200 rounded-xl text-center">
            <p className="text-xs font-medium text-emerald-700">最近抽出結果</p>
            <p className="text-lg font-bold text-slate-900 mt-0.5">
              <span className="font-mono tabular-nums mr-1.5 text-emerald-700">
                {lastPicked.student.id}
              </span>
              {lastPicked.student.name}
              <span className="mx-2 text-slate-300">→</span>
              <span className="text-[#1D4ED8]">{lastPicked.groupName}</span>
            </p>
          </div>
        ) : (
          <p className="text-sm text-slate-500 text-center">
            {nextGroupName
              ? `即將抽出「${nextGroupName}」的下一位成員`
              : '所有組別均已額滿'}
          </p>
        )}
      </div>

      <button
        type="button"
        disabled={isSpinning || disabled || remainingStudents.length === 0 || !nextGroupName}
        onClick={() => triggerSpin(false)}
        className="w-full max-w-xs px-6 py-3.5 text-base font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:bg-slate-300 disabled:cursor-not-allowed rounded-xl shadow-xs transition-colors cursor-pointer"
      >
        {isSpinning ? '輪盤旋轉中…' : remainingStudents.length === 0 ? '已全數抽完' : '旋轉輪盤抽 1 人'}
      </button>
    </div>
  );
}
