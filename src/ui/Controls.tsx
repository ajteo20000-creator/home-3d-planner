// 보기 설정 컨트롤(데스크톱 툴바·모바일 시트 공용)
import type { ReactNode } from 'react';
import { useStore } from 'zustand';
import { redo, undo, useAppStore, type LevelView, type ViewMode } from '../store/useAppStore';

export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-xl bg-[var(--subtle)] p-1">
      {options.map((o) => (
        <button
          key={o.value}
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`min-h-9 rounded-lg px-3 text-[13px] font-semibold transition-colors ${value === o.value ? 'bg-[var(--panel)] text-[var(--text)] shadow-sm' : 'text-[var(--muted)]'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      aria-pressed={on}
      onClick={onClick}
      className={`min-h-9 rounded-xl border px-3 text-[13px] font-semibold transition-colors ${on ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]' : 'border-[var(--border)] text-[var(--muted)]'}`}
    >
      {children}
    </button>
  );
}

export function ViewModeSwitch() {
  const v = useAppStore((s) => s.viewMode);
  const set = useAppStore((s) => s.setViewMode);
  return <Segmented<ViewMode> label="보기 모드" value={v} onChange={set} options={[{ value: '3d', label: '3D' }, { value: '2d', label: '2D 평면' }]} />;
}

export function LevelSwitch() {
  const v = useAppStore((s) => s.levelView);
  const set = useAppStore((s) => s.setLevelView);
  return (
    <Segmented<LevelView>
      label="층 보기"
      value={v}
      onChange={set}
      options={[
        { value: 'all', label: '전체' },
        { value: 'ground', label: '1층만' },
        { value: 'loft', label: '복층만' },
      ]}
    />
  );
}

export function WallToggles() {
  const cutaway = useAppStore((s) => s.cutaway);
  const lowWalls = useAppStore((s) => s.lowWalls);
  const tc = useAppStore((s) => s.toggleCutaway);
  const tl = useAppStore((s) => s.toggleLowWalls);
  return (
    <>
      <Toggle on={cutaway} onClick={tc}>
        앞벽 자동 숨김
      </Toggle>
      <Toggle on={lowWalls} onClick={tl}>
        벽 낮추기
      </Toggle>
    </>
  );
}

export function GridToggle() {
  const on = useAppStore((s) => s.gridSnap);
  const t = useAppStore((s) => s.toggleGrid);
  return (
    <Toggle on={on} onClick={t}>
      5cm 격자
    </Toggle>
  );
}

export function UndoRedo() {
  const canUndo = useStore(useAppStore.temporal, (s) => s.pastStates.length > 0);
  const canRedo = useStore(useAppStore.temporal, (s) => s.futureStates.length > 0);
  return (
    <div className="flex gap-1">
      <button aria-label="되돌리기" title="되돌리기 (Ctrl+Z)" disabled={!canUndo} onClick={undo} className="icon-btn">
        ↶
      </button>
      <button aria-label="다시하기" title="다시하기 (Ctrl+Shift+Z)" disabled={!canRedo} onClick={redo} className="icon-btn">
        ↷
      </button>
    </div>
  );
}
