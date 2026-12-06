import { useEffect } from 'react';
import { Scene } from './scene/Scene';
import { CatalogPanel } from './ui/CatalogPanel';
import { ChecksBadge, ChecksPanel } from './ui/ChecksPanel';
import { GridToggle, LevelSwitch, UndoRedo, ViewModeSwitch, WallToggles } from './ui/Controls';
import { FloorplanEditor } from './ui/FloorplanEditor';
import { Inspector } from './ui/Inspector';
import { MobileSheet } from './ui/MobileSheet';
import { Plan2D } from './ui/Plan2D';
import { StylePanel } from './ui/StylePanel';
import { addAtView } from './ui/addAtView';
import { useIsMobile } from './ui/useIsMobile';
import { redo, undo, useAppStore, type Panel } from './store/useAppStore';
import { useChecks } from './store/useChecks';

function useShortcuts() {
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      const s = useAppStore.getState();
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      const sel = s.selectedId && !s.selectedId.startsWith('fixture:') ? s.selectedId : null;
      if (!sel) return;
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        s.removeItem(sel);
      } else if (e.key.toLowerCase() === 'r') s.rotateItem(sel, e.shiftKey ? -90 : 90);
      else if (e.key === 'Escape') s.select(null);
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);
}

/** PC: 카탈로그에서 끌어다 놓기 */
const dropProps = {
  onDragOver: (e: React.DragEvent) => {
    if (e.dataTransfer.types.includes('text/catalog-id')) e.preventDefault();
  },
  onDrop: (e: React.DragEvent) => {
    const id = e.dataTransfer.getData('text/catalog-id');
    if (!id) return;
    e.preventDefault();
    addAtView(id, undefined, { x: e.clientX, y: e.clientY });
  },
};

// 모바일 탭바 (플랜 탭은 Phase 5 — 지금은 '도면' 자리)
const TABS: { id: Panel; label: string; icon: string; ready: boolean }[] = [
  { id: 'catalog', label: '가구', icon: '🛋', ready: true },
  { id: 'style', label: '꾸미기', icon: '🎨', ready: true },
  { id: 'view', label: '보기', icon: '👁', ready: true },
  { id: 'floorplan', label: '도면', icon: '📐', ready: true },
  { id: 'checks', label: '체크', icon: '✓', ready: true },
];

const SHEET_TITLE: Record<string, string> = { style: '꾸미기', view: '보기', floorplan: '도면 설정', catalog: '가구 추가', inspector: '가구 속성', checks: '체크' };

export default function App() {
  const isMobile = useIsMobile();
  const viewMode = useAppStore((s) => s.viewMode);
  const panel = useAppStore((s) => s.panel);
  const setPanel = useAppStore((s) => s.setPanel);
  const selectedId = useAppStore((s) => s.selectedId);
  const nChecks = useChecks().length;
  useShortcuts();

  const canvas = viewMode === '3d' ? <Scene /> : <Plan2D />;

  if (isMobile) {
    const close = () => setPanel(null);
    return (
      <div className="flex h-full flex-col bg-[var(--bg)] text-[var(--text)]">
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
          {panel && (
            <MobileSheet title={SHEET_TITLE[panel]} onClose={close}>
              {panel === 'view' && (
                <div className="space-y-4 pb-6">
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-[var(--muted)]">보기 모드</p>
                    <ViewModeSwitch />
                  </div>
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-[var(--muted)]">층 (가구도 이 층에 놓여요)</p>
                    <LevelSwitch />
                  </div>
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-[var(--muted)]">벽·배치</p>
                    <div className="flex flex-wrap gap-2">
                      <WallToggles />
                      <GridToggle />
                    </div>
                  </div>
                  <p className="text-xs leading-relaxed text-[var(--muted)]">빈 곳 한 손가락 = 돌리기 · 두 손가락 = 이동·확대 · 가구 위 한 손가락 = 가구 옮기기</p>
                </div>
              )}
              {panel === 'floorplan' && <FloorplanEditor />}
              {panel === 'style' && <StylePanel />}
              {panel === 'catalog' && <CatalogPanel onPicked={close} />}
              {panel === 'inspector' && <Inspector />}
              {panel === 'checks' && <ChecksPanel onPick={close} />}
            </MobileSheet>
          )}
        </main>
        <nav className="grid grid-cols-5 border-t border-[var(--border)] bg-[var(--panel)] pb-[env(safe-area-inset-bottom)]">
          {TABS.map((t) => {
            const active = t.ready && panel === t.id;
            return (
              <button
                key={t.label}
                disabled={!t.ready}
                onClick={() => setPanel(active ? null : t.id)}
                className={`relative flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${active ? 'text-[var(--accent)]' : 'text-[var(--muted)]'} disabled:opacity-35`}
                title={t.ready ? t.label : '다음 단계에서 열려요'}
              >
                <span className="text-lg leading-none">{t.icon}</span>
                {t.label}
                {t.id === 'checks' && nChecks > 0 && (
                  <span className="absolute right-[calc(50%-20px)] top-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--danger)] px-1 text-[10px] text-white">{nChecks}</span>
                )}
              </button>
            );
          })}
        </nav>
      </div>
    );
  }

  const right = panel === 'floorplan' ? 'floorplan' : panel === 'checks' ? 'checks' : panel === 'style' ? 'style' : selectedId ? 'inspector' : null;
  return (
    <div className="flex h-full flex-col bg-[var(--bg)] text-[var(--text)]">
      <header className="flex h-14 items-center gap-2 border-b border-[var(--border)] bg-[var(--panel)] px-4">
        <h1 className="mr-2 text-base font-bold whitespace-nowrap">
          우리집 <span className="text-[var(--accent)]">3D</span> 꾸미기
        </h1>
        <ViewModeSwitch />
        <LevelSwitch />
        <div className="flex gap-2">
          <WallToggles />
          <GridToggle />
        </div>
        <div className="flex-1" />
        <UndoRedo />
        <ChecksBadge onClick={() => setPanel(panel === 'checks' ? null : 'checks')} />
        <button onClick={() => setPanel(panel === 'style' ? null : 'style')} aria-pressed={panel === 'style'} className={`btn whitespace-nowrap ${panel === 'style' ? 'btn-accent' : ''}`} data-testid="style-button">
          🎨 꾸미기
        </button>
        <button onClick={() => setPanel(panel === 'floorplan' ? null : 'floorplan')} aria-pressed={panel === 'floorplan'} className={`btn whitespace-nowrap ${panel === 'floorplan' ? 'btn-accent' : ''}`}>
          📐 도면 설정
        </button>
      </header>
      <main className="flex min-h-0 flex-1">
        <aside className="w-[280px] shrink-0 overflow-y-auto border-r border-[var(--border)] bg-[var(--panel)] px-4 pt-4">
          <h2 className="mb-3 text-base font-bold">가구</h2>
          <CatalogPanel />
        </aside>
        <div className="relative min-w-0 flex-1" {...dropProps}>
          {canvas}
        </div>
        {right && (
          <aside className="w-[340px] shrink-0 overflow-y-auto border-l border-[var(--border)] bg-[var(--panel)] px-5 pt-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-bold">{right === 'floorplan' ? '도면 설정' : right === 'checks' ? '체크' : right === 'style' ? '꾸미기' : '가구 속성'}</h2>
              <button className="icon-btn" aria-label="패널 닫기" onClick={() => (right === 'inspector' ? useAppStore.getState().select(null) : setPanel(null))}>
                ✕
              </button>
            </div>
            {right === 'floorplan' && <FloorplanEditor />}
            {right === 'checks' && <ChecksPanel />}
            {right === 'style' && <StylePanel />}
            {right === 'inspector' && <Inspector />}
          </aside>
        )}
      </main>
    </div>
  );
}
