// 미용실 3D 시안 앱: 데스크톱 = 왼쪽 패널 + 3D / 모바일 = 3D + 아래 탭·시트
import { Component, useEffect, useState, type ReactNode } from 'react';
import { useStore } from 'zustand';
import { useIsMobile } from '../ui/useIsMobile';
import { SalonScene } from './Scene';
import { redo, undo, useSalon, type CameraPreset, type Panel } from './store';
import { CatalogPanel, Inspector, ShopPanel } from './ui';
import { DEFAULT_SPOTS } from './data';
import { usePresent } from './present';

const CAMS: { id: CameraPreset; label: string }[] = [
  { id: 'overview', label: '전체' },
  { id: 'front', label: '외관' },
  { id: 'inside', label: '내부' },
  { id: 'top', label: '위에서' },
];

/** 지금 3D 화면 → PNG. 아티팩트 화면은 다운로드가 막힐 수 있어 미리보기 창에서 저장하게 한다 */
const shotState: { open: (url: string) => void } = { open: () => {} };
function saveImage() {
  const canvas = document.querySelector('[data-testid="salon-canvas"] canvas') as HTMLCanvasElement | null;
  if (!canvas) return;
  shotState.open(canvas.toDataURL('image/png'));
}

function ShotModal() {
  const [url, setUrl] = useState<string | null>(null);
  const name = useSalon((s) => s.project.name) || '매장 시안';
  useEffect(() => {
    shotState.open = setUrl;
  }, []);
  if (!url) return null;
  const share = async () => {
    try {
      const blob = await (await fetch(url)).blob();
      const file = new File([blob], `${name}.png`, { type: 'image/png' });
      await navigator.share({ files: [file], title: name });
    } catch {
      /* 공유 불가·취소 */
    }
  };
  const canShare = typeof navigator.canShare === 'function';
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => setUrl(null)} data-testid="shot-modal">
      <div className="w-full max-w-3xl space-y-3 rounded-2xl bg-[var(--panel)] p-4 text-[var(--text)]" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <span className="text-[15px] font-bold">📸 시안 이미지</span>
          <button className="icon-btn !h-8 !w-8" onClick={() => setUrl(null)} aria-label="닫기">
            ✕
          </button>
        </div>
        <img src={url} alt="시안 이미지" className="max-h-[65vh] w-full rounded-lg border border-[var(--border)] object-contain" />
        <p className="text-[12px] text-[var(--muted)]">버튼으로 안 받아지면 이미지를 <b>길게 누르거나(폰) 오른쪽 클릭(PC)</b>해서 저장하세요.</p>
        <div className="flex gap-2">
          <a className="btn btn-accent flex flex-1 items-center justify-center" href={url} download={`${name}.png`}>
            내려받기
          </a>
          {canShare && (
            <button className="btn flex-1" onClick={share}>
              공유(카톡 등)
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/** 3D를 못 여는 기기에서도 패널은 보이게 */
class SceneGuard extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="flex h-full items-center justify-center p-6 text-center" data-testid="scene-error">
        <div className="max-w-sm space-y-2">
          <p className="text-[15px] font-bold">3D 화면을 열 수 없어요</p>
          <p className="text-[13px] text-[var(--muted)]">이 브라우저에서 3D 그래픽(WebGL)이 꺼져 있어요. 크롬·사파리 최신 버전으로 열거나, 브라우저 설정에서 '하드웨어 가속'을 켜 주세요.</p>
        </div>
      </div>
    );
  }
}

function useHistory() {
  const past = useStore(useSalon.temporal, (s) => s.pastStates.length);
  const future = useStore(useSalon.temporal, (s) => s.futureStates.length);
  return { canUndo: past > 0, canRedo: future > 0 };
}

function TopBar({ mobile }: { mobile: boolean }) {
  const { canUndo, canRedo } = useHistory();
  const name = useSalon((s) => s.project.name);
  const night = useSalon((s) => s.project.night);
  const setNight = useSalon((s) => s.setNight);
  const saveError = useSalon((s) => s.saveError);
  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b border-[var(--border)] bg-[var(--panel)] px-3">
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-[13px] font-black text-white" style={{ background: 'var(--accent)' }}>
          R
        </span>
        <div className="min-w-0">
          <input
            value={name}
            onChange={(e) => useSalon.setState((s) => ({ project: { ...s.project, name: e.target.value } }))}
            className="w-full truncate bg-transparent text-[15px] font-bold outline-none"
            aria-label="시안 이름"
          />
          {!mobile && <p className="-mt-0.5 text-[11px] text-[var(--muted)]">미용실 3D 시안 · 시트지 · 홍보물 · 간판 · LED</p>}
        </div>
      </div>
      {saveError && (
        <span className="hidden text-[11px] text-[var(--muted)] sm:inline" title={saveError === 'full' ? '사진이 많아 저장 공간이 찼어요' : '이 화면에서는 브라우저 저장이 막혀 있어요'}>
          {saveError === 'full' ? '⚠ 저장 공간 부족 — 사진을 줄여 주세요' : '자동저장 꺼짐 (이 화면에선 저장 안 됨)'}
        </span>
      )}
      <button className="btn btn-accent" onClick={startPresent} data-testid="present-start">
        ▶{mobile ? '' : ' 발표 모드'}
      </button>
      <button className="icon-btn" onClick={undo} disabled={!canUndo} aria-label="되돌리기" data-testid="undo">
        ↶
      </button>
      <button className="icon-btn" onClick={redo} disabled={!canRedo} aria-label="다시하기">
        ↷
      </button>
      {!mobile && (
        <>
          <button className={`btn ${night ? 'btn-accent' : ''}`} onClick={() => setNight(!night)} data-testid="night-toggle">
            {night ? '🌙 밤' : '☀ 낮'}
          </button>
          <button className="btn" onClick={saveImage} data-testid="save-image">
            📸 이미지 저장
          </button>
        </>
      )}
    </header>
  );
}

function startPresent() {
  const s = useSalon.getState();
  s.select(null);
  s.setPanel(null);
  usePresent.getState().start();
  document.documentElement.requestFullscreen?.().catch(() => {});
}
function stopPresent() {
  usePresent.getState().stop();
  if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
}

/** 발표 모드: 3D 전체 화면 + 장면 자막 + 넘기기 + 브랜딩 전/후 */
function PresentView() {
  const p = usePresent();
  const spots = useSalon((s) => s.project.spots) ?? DEFAULT_SPOTS;
  const night = useSalon((s) => s.project.night);
  const setNight = useSalon((s) => s.setNight);
  const name = useSalon((s) => s.project.name);
  const count = spots.length;
  const spot = spots[p.i % count];
  const next = () => p.go(p.i + 1, count);
  const prev = () => p.go(p.i - 1, count);
  useEffect(() => {
    if (!p.auto) return;
    const t = window.setTimeout(() => usePresent.getState().go(usePresent.getState().i + 1, count), 6500);
    return () => window.clearTimeout(t);
  }, [p.auto, p.i, p.n, count]);
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const st = usePresent.getState();
      if (e.key === 'Escape') stopPresent();
      else if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') {
        e.preventDefault();
        st.go(st.i + 1, count);
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') st.go(st.i - 1, count);
      else if (e.key.toLowerCase() === 'b') st.toggleBefore();
      else if (e.key.toLowerCase() === 'n') useSalon.getState().setNight(!useSalon.getState().project.night);
    };
    window.addEventListener('keydown', on);
    // 브라우저 전체 화면을 Esc로 나가면 발표 모드도 끝
    const fs = () => !document.fullscreenElement && usePresent.getState().on && usePresent.getState().stop();
    document.addEventListener('fullscreenchange', fs);
    return () => {
      window.removeEventListener('keydown', on);
      document.removeEventListener('fullscreenchange', fs);
    };
  }, [count]);
  const pill = 'pointer-events-auto rounded-full px-3.5 py-2 text-[13px] font-semibold backdrop-blur transition';
  return (
    <div className="fixed inset-0 bg-black text-white" data-testid="present">
      <SceneGuard>
        <SalonScene />
      </SceneGuard>
      {/* 위: 브랜드 + 나가기 */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between bg-gradient-to-b from-black/45 to-transparent p-4 sm:p-6">
        <div className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-xl text-[15px] font-black" style={{ background: '#E8002D' }}>
            R
          </span>
          <div>
            <p className="text-[11px] font-semibold tracking-[0.18em] opacity-80">RRAY SPECIALTY STORE</p>
            <p className="text-[15px] font-bold leading-tight">{name}</p>
          </div>
        </div>
        <button className={`${pill} bg-white/15 hover:bg-white/25`} onClick={stopPresent} data-testid="present-exit">
          ✕ 나가기
        </button>
      </div>
      {p.before && (
        <div className="pointer-events-none absolute left-1/2 top-20 -translate-x-1/2 rounded-full bg-black/60 px-4 py-1.5 text-[13px] font-semibold" data-testid="before-badge">
          BEFORE · 기본 매장
        </div>
      )}
      {/* 아래: 자막 + 조작 */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 via-black/35 to-transparent px-4 pb-5 pt-16 sm:px-8 sm:pb-7">
        <div className="mx-auto max-w-4xl">
          <div className="flex items-center gap-2 text-[12px] font-bold tracking-[0.14em]" style={{ color: '#ff5a73' }}>
            <span className="inline-block h-[2px] w-6" style={{ background: '#E8002D' }} />
            {String(p.i + 1).padStart(2, '0')} / {String(count).padStart(2, '0')}
          </div>
          <h2 className="mt-1 text-[24px] font-extrabold tracking-tight sm:text-[34px]" data-testid="present-title">
            {spot.title}
          </h2>
          <p className="mt-1 max-w-2xl text-[14px] leading-relaxed opacity-90 sm:text-[17px]">{spot.caption}</p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button className={`${pill} bg-white/15 hover:bg-white/25`} onClick={prev} aria-label="이전 장면">
              ◀
            </button>
            <button className={`${pill} bg-white text-black`} onClick={next} data-testid="present-next" aria-label="다음 장면">
              다음 ▶
            </button>
            <button className={`${pill} ${p.auto ? 'bg-[#E8002D]' : 'bg-white/15 hover:bg-white/25'}`} onClick={p.toggleAuto} data-testid="present-auto">
              {p.auto ? '❚❚ 자동 멈춤' : '⟳ 자동 재생'}
            </button>
            <span className="mx-1 hidden h-5 w-px bg-white/25 sm:inline-block" />
            <button className={`${pill} ${p.before ? 'bg-white text-black' : 'bg-white/15 hover:bg-white/25'}`} onClick={p.toggleBefore} data-testid="present-before">
              {p.before ? 'AFTER 보기' : 'BEFORE 보기'}
            </button>
            <button className={`${pill} bg-white/15 hover:bg-white/25`} onClick={() => setNight(!night)}>
              {night ? '☀ 낮' : '🌙 밤'}
            </button>
            <div className="ml-auto hidden gap-1.5 sm:flex">
              {spots.map((sp, k) => (
                <button key={k} title={sp.title} onClick={() => p.go(k, count)} className="pointer-events-auto h-2 rounded-full transition-all" style={{ width: k === p.i ? 22 : 8, background: k === p.i ? '#E8002D' : 'rgba(255,255,255,0.45)' }} />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function CameraBar() {
  const preset = useSalon((s) => s.camera.preset);
  const go = useSalon((s) => s.goCamera);
  return (
    <div className="pointer-events-auto flex gap-1 rounded-xl border border-[var(--border)] bg-[var(--panel)]/95 p-1 shadow-sm backdrop-blur">
      {CAMS.map((c) => (
        <button key={c.id} onClick={() => go(c.id)} className={`rounded-lg px-3 py-1.5 text-[13px] font-semibold ${preset === c.id ? 'bg-[var(--accent)] text-white' : 'text-[var(--text)]'}`} data-testid={`cam-${c.id}`}>
          {c.label}
        </button>
      ))}
    </div>
  );
}

const TABS: { id: Exclude<Panel, null>; label: string }[] = [
  { id: 'add', label: '＋ 물건' },
  { id: 'item', label: '선택' },
  { id: 'shop', label: '매장' },
];

function PanelBody({ panel }: { panel: Exclude<Panel, null> }) {
  if (panel === 'item') return <Inspector />;
  if (panel === 'shop') return <ShopPanel />;
  return <CatalogPanel />;
}

function Desktop() {
  const panel = useSalon((s) => s.panel) ?? 'add';
  const setPanel = useSalon((s) => s.setPanel);
  return (
    <div className="flex h-full flex-col bg-[var(--bg)] text-[var(--text)]">
      <TopBar mobile={false} />
      <div className="flex min-h-0 flex-1">
        <aside className="flex w-[340px] shrink-0 flex-col border-r border-[var(--border)] bg-[var(--panel)]">
          <nav className="flex gap-1 border-b border-[var(--border)] p-2">
            {TABS.map((t) => (
              <button key={t.id} onClick={() => setPanel(t.id)} className={`flex-1 rounded-lg py-2 text-[13px] font-semibold ${panel === t.id ? 'bg-[var(--accent-soft)] text-[var(--accent)]' : 'text-[var(--muted)]'}`} data-testid={`tab-${t.id}`}>
                {t.label}
              </button>
            ))}
          </nav>
          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            <PanelBody panel={panel} />
          </div>
        </aside>
        <main className="relative min-w-0 flex-1">
          <SceneGuard>
            <SalonScene />
          </SceneGuard>
          <div className="pointer-events-none absolute inset-x-0 top-3 flex justify-center">
            <CameraBar />
          </div>
          <p className="pointer-events-none absolute bottom-3 left-3 text-[11px] text-[var(--muted)]">드래그: 회전 · 오른쪽 드래그: 이동 · 휠: 확대 · 물건을 끌어 옮기기</p>
        </main>
      </div>
    </div>
  );
}

function Mobile() {
  const panel = useSalon((s) => s.panel);
  const setPanel = useSalon((s) => s.setPanel);
  const night = useSalon((s) => s.project.night);
  const setNight = useSalon((s) => s.setNight);
  return (
    <div className="flex h-full flex-col bg-[var(--bg)] text-[var(--text)]">
      <TopBar mobile />
      <main className="relative min-h-0 flex-1">
        <SceneGuard>
            <SalonScene />
          </SceneGuard>
        <div className="pointer-events-none absolute inset-x-0 top-2 flex justify-center">
          <CameraBar />
        </div>
        {panel && (
          <div className="absolute inset-x-0 bottom-0 max-h-[58%] overflow-y-auto rounded-t-2xl border-t border-[var(--border)] bg-[var(--panel)] p-4 pb-6 shadow-[0_-6px_24px_rgba(0,0,0,0.12)]" data-testid="sheet">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[14px] font-bold">{TABS.find((t) => t.id === panel)?.label.replace('＋ ', '')}</span>
              <button className="icon-btn !h-8 !w-8 text-[var(--muted)]" onClick={() => setPanel(null)} aria-label="닫기">
                ✕
              </button>
            </div>
            <PanelBody panel={panel} />
          </div>
        )}
      </main>
      <nav className="grid shrink-0 grid-cols-5 border-t border-[var(--border)] bg-[var(--panel)] pb-[env(safe-area-inset-bottom)]">
        {TABS.map((t) => (
          <button key={t.id} onClick={() => setPanel(panel === t.id ? null : t.id)} className={`h-14 text-[13px] font-semibold ${panel === t.id ? 'text-[var(--accent)]' : 'text-[var(--muted)]'}`} data-testid={`mtab-${t.id}`}>
            {t.label}
          </button>
        ))}
        <button onClick={() => setNight(!night)} className="h-14 text-[13px] font-semibold text-[var(--muted)]" data-testid="night-toggle">
          {night ? '🌙 밤' : '☀ 낮'}
        </button>
        <button onClick={saveImage} className="h-14 text-[13px] font-semibold text-[var(--muted)]" data-testid="save-image">
          📸 저장
        </button>
      </nav>
    </div>
  );
}

export default function App() {
  const mobile = useIsMobile();
  // 키보드: Ctrl+Z / Ctrl+Shift+Z, Delete
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || usePresent.getState().on) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        const id = useSalon.getState().selectedId;
        if (id) useSalon.getState().remove(id);
      }
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);
  const presenting = usePresent((s) => s.on);
  return (
    <>
      {presenting ? <PresentView /> : mobile ? <Mobile /> : <Desktop />}
      <ShotModal />
    </>
  );
}
