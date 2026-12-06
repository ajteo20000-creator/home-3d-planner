import { useEffect, useState } from 'react';
import { Scene } from './scene/Scene';
import { LevelSwitch, UndoRedo, ViewModeSwitch, WallToggles } from './ui/Controls';
import { FloorplanEditor } from './ui/FloorplanEditor';
import { MobileSheet } from './ui/MobileSheet';
import { Plan2D } from './ui/Plan2D';
import { redo, undo, useAppStore } from './store/useAppStore';

function useIsMobile() {
  const q = '(max-width: 767px)';
  const [m, setM] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const mq = window.matchMedia(q);
    const on = () => setM(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return m;
}

function useShortcuts() {
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      }
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);
}

// 모바일 탭바: Phase 1에서는 '보기'와 '도면'만 동작, 나머지는 다음 Phase에서 연결
const TABS = [
  { id: 'furniture', label: '가구', icon: '🛋', ready: false },
  { id: 'style', label: '꾸미기', icon: '🎨', ready: false },
  { id: 'view', label: '보기', icon: '👁', ready: true },
  { id: 'floorplan', label: '도면', icon: '📐', ready: true },
  { id: 'check', label: '체크', icon: '✓', ready: false },
] as const;

export default function App() {
  const isMobile = useIsMobile();
  const viewMode = useAppStore((s) => s.viewMode);
  const panel = useAppStore((s) => s.panel);
  const setPanel = useAppStore((s) => s.setPanel);
  useShortcuts();

  const canvas = viewMode === '3d' ? <Scene /> : <Plan2D />;

  if (isMobile) {
    return (
      <div className="flex h-dvh flex-col bg-[var(--bg)] text-[var(--text)]">
        <header className="flex h-12 items-center gap-2 px-3">
          <h1 className="flex-1 text-[15px] font-bold">
            우리집 <span className="text-[var(--accent)]">3D</span>
          </h1>
          <UndoRedo />
        </header>
        <main className="relative flex-1 overflow-hidden">
          {canvas}
          <div className="pointer-events-none absolute inset-x-0 top-2 flex justify-center">
            <div className="pointer-events-auto rounded-2xl bg-[var(--panel)]/90 shadow-sm backdrop-blur">
              <ViewModeSwitch />
            </div>
          </div>
          {panel === 'view' && (
            <MobileSheet title="보기" onClose={() => setPanel(null)}>
              <div className="space-y-4 pb-6">
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[var(--muted)]">보기 모드</p>
                  <ViewModeSwitch />
                </div>
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[var(--muted)]">층</p>
                  <LevelSwitch />
                </div>
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[var(--muted)]">벽</p>
                  <div className="flex flex-wrap gap-2">
                    <WallToggles />
                  </div>
                </div>
                <p className="text-xs leading-relaxed text-[var(--muted)]">한 손가락으로 돌리고, 두 손가락으로 이동·확대해요.</p>
              </div>
            </MobileSheet>
          )}
          {panel === 'floorplan' && (
            <MobileSheet title="도면 설정" onClose={() => setPanel(null)}>
              <FloorplanEditor />
            </MobileSheet>
          )}
        </main>
        <nav className="grid grid-cols-5 border-t border-[var(--border)] bg-[var(--panel)] pb-[env(safe-area-inset-bottom)]">
          {TABS.map((t) => {
            const active = panel === t.id;
            return (
              <button
                key={t.id}
                disabled={!t.ready}
                onClick={() => setPanel(active ? null : (t.id as 'view' | 'floorplan'))}
                className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${active ? 'text-[var(--accent)]' : 'text-[var(--muted)]'} disabled:opacity-35`}
                title={t.ready ? t.label : '다음 단계에서 열려요'}
              >
                <span className="text-lg leading-none">{t.icon}</span>
                {t.label}
              </button>
            );
          })}
        </nav>
      </div>
    );
  }

  return (
    <div className="flex h-dvh flex-col bg-[var(--bg)] text-[var(--text)]">
      <header className="flex h-14 items-center gap-3 border-b border-[var(--border)] bg-[var(--panel)] px-4">
        <h1 className="mr-2 text-base font-bold">
          우리집 <span className="text-[var(--accent)]">3D</span> 꾸미기
        </h1>
        <ViewModeSwitch />
        <LevelSwitch />
        <div className="flex gap-2">
          <WallToggles />
        </div>
        <div className="flex-1" />
        <UndoRedo />
        <button
          onClick={() => setPanel(panel === 'floorplan' ? null : 'floorplan')}
          aria-pressed={panel === 'floorplan'}
          className={`btn ${panel === 'floorplan' ? 'btn-accent' : ''}`}
        >
          📐 도면 설정
        </button>
      </header>
      <main className="flex min-h-0 flex-1">
        <div className="relative min-w-0 flex-1">{canvas}</div>
        {panel === 'floorplan' && (
          <aside className="w-[380px] overflow-y-auto border-l border-[var(--border)] bg-[var(--panel)] px-5 pt-4">
            <h2 className="mb-3 text-base font-bold">도면 설정</h2>
            <FloorplanEditor />
          </aside>
        )}
      </main>
    </div>
  );
}
