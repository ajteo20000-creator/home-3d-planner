// 미용실 3D 시안 앱: 데스크톱 = 왼쪽 패널 + 3D / 모바일 = 3D + 아래 탭·시트
import { Component, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useStore } from 'zustand';
import { useIsMobile } from '../ui/useIsMobile';
import { SalonScene } from './Scene';
import { moodOf } from './mood';
import { redo, undo, useSalon, type CameraPreset, type Panel } from './store';
import { CatalogPanel, Inspector, ShopPanel } from './ui';
import type { Kind } from './data';
import { readImage } from './images';
import { hasPkg, PACKAGES, pkgDef, tourSteps } from './packages';
import { usePresent, useWalk } from './present';
import { walkApi } from './walk';

const CAMS: { id: CameraPreset; label: string }[] = [
  { id: 'overview', label: '전체' },
  { id: 'front', label: '외관' },
  { id: 'inside', label: '내부' },
  { id: 'top', label: '위에서' },
  { id: 'walk', label: '🚶 걸어보기' },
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
  const mood = moodOf(useSalon((s) => s.project.mood));
  const setMood = useSalon((s) => s.setMood);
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
          <button className="btn" onClick={() => setMood(mood.id === 'charlang' ? 'rray' : 'charlang')} title="브랜드 톤 바꾸기 (찰랑 톤 ↔ Rray 레드)" data-testid="mood-toggle">
            <span className="inline-flex overflow-hidden rounded-sm">{mood.swatch.map((c) => <span key={c} className="h-3.5 w-1.5" style={{ background: c }} />)}</span>
            {mood.name}
          </button>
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
  useWalk.getState().setPlacing(null);
  if (s.camera.preset === 'walk') s.goCamera('overview');
  usePresent.getState().start();
  document.documentElement.requestFullscreen?.().catch(() => {});
}
function stopPresent() {
  usePresent.getState().stop();
  if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
}

const REVEAL_DELAY = 1450; // 카메라가 도착한 뒤 물건이 '딱' 세팅되도록

/** 발표 모드: 평범한 매장 → 패키지가 하나씩 세팅되며 업그레이드 */
function PresentView() {
  const p = usePresent();
  const shop = useSalon((s) => s.project.shop);
  const steps = useMemo(() => tourSteps(shop), [shop]);
  const night = useSalon((s) => s.project.night);
  const setNight = useSalon((s) => s.setNight);
  const name = useSalon((s) => s.project.name);
  const count = steps.length;
  const step = steps[p.i];
  const next = () => p.go(p.i + 1, count);
  const prev = () => p.go(p.i - 1, count);
  // 앞으로 가면: 카메라 이동 → 잠시 뒤 세팅
  useEffect(() => {
    if (p.shown >= p.i) return;
    const t = window.setTimeout(() => usePresent.getState().reveal(usePresent.getState().i), REVEAL_DELAY);
    return () => window.clearTimeout(t);
  }, [p.i, p.shown]);
  useEffect(() => {
    if (!p.auto) return;
    const t = window.setTimeout(() => {
      const st = usePresent.getState();
      if (st.i >= count - 1) st.toggleAuto();
      else st.go(st.i + 1, count);
    }, 7000);
    return () => window.clearTimeout(t);
  }, [p.auto, p.i, count]);
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const st = usePresent.getState();
      if (e.key === 'Escape') stopPresent();
      else if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown' || e.key === 'Enter') {
        e.preventDefault();
        st.go(st.i + 1, count);
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') st.go(st.i - 1, count);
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
  const done = !!step.pkg && p.shown >= p.i;
  const pill = 'pointer-events-auto rounded-full px-3.5 py-2 text-[13px] font-semibold backdrop-blur transition';
  return (
    <div className="fixed inset-0 bg-black text-white" data-testid="present">
      <SceneGuard>
        <SalonScene />
      </SceneGuard>
      {/* 위: 브랜드 + 단계 + 나가기 */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 bg-gradient-to-b from-black/45 to-transparent p-4 sm:p-6">
        <div className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-xl text-[15px] font-black" style={{ background: 'var(--accent)' }}>
            R
          </span>
          <div>
            <p className="text-[11px] font-semibold tracking-[0.18em] opacity-80">RRAY SPECIALTY STORE</p>
            <p className="text-[15px] font-bold leading-tight">{name}</p>
          </div>
        </div>
        <div className="hidden flex-1 justify-center gap-1.5 pt-2 md:flex">
          {steps.slice(1, -1).map((st, k) => {
            const on = p.shown >= k + 1;
            return (
              <span key={k} className="rounded-full px-3 py-1 text-[12px] font-semibold transition-all duration-500" style={{ background: on ? 'var(--hi)' : 'rgba(255,255,255,0.14)', color: on ? 'var(--hi-fg)' : undefined, opacity: on ? 1 : 0.75 }}>
                {on ? '✓ ' : ''}
                {st.title}
              </span>
            );
          })}
        </div>
        <button className={`${pill} bg-white/15 hover:bg-white/25`} onClick={stopPresent} data-testid="present-exit">
          ✕ 나가기
        </button>
      </div>
      {step.pkg && (
        <div key={`${p.i}-${done}`} className="pointer-events-none absolute left-1/2 top-20 -translate-x-1/2 animate-[salon-pop_0.45s_ease-out] rounded-full px-4 py-1.5 text-[13px] font-bold shadow-lg md:top-24" style={{ background: done ? 'var(--hi)' : 'rgba(0,0,0,0.55)', color: done ? 'var(--hi-fg)' : undefined }} data-testid="present-badge">
          {done ? `✦ ${pkgDef(step.pkg).name} 세팅 완료` : `${pkgDef(step.pkg).name} 세팅 중…`}
        </div>
      )}
      {/* 아래: 자막 + 조작 */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 via-black/35 to-transparent px-4 pb-5 pt-16 sm:px-8 sm:pb-7">
        <div className="mx-auto max-w-4xl">
          <div className="flex items-center gap-2 text-[12px] font-bold tracking-[0.14em]" style={{ color: '#ff5a73' }}>
            <span className="inline-block h-[2px] w-6" style={{ background: 'var(--hi)' }} />
            {p.i === 0 ? 'BEFORE' : p.i === count - 1 ? 'AFTER' : `STEP ${p.i} / ${count - 2}`}
          </div>
          <h2 className="mt-1 text-[24px] font-extrabold tracking-tight sm:text-[34px]" data-testid="present-title">
            {step.title}
          </h2>
          <p className="mt-1 max-w-2xl text-[14px] leading-relaxed opacity-90 sm:text-[17px]">{step.caption}</p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button className={`${pill} bg-white/15 hover:bg-white/25`} onClick={prev} disabled={p.i === 0} aria-label="이전 장면">
              ◀
            </button>
            {p.i < count - 1 ? (
              <button className={`${pill} bg-white text-black`} onClick={next} data-testid="present-next" aria-label="다음 장면">
                {p.i === 0 ? 'Rray 입히기 ▶' : '다음 ▶'}
              </button>
            ) : (
              <button className={`${pill} bg-white text-black`} onClick={() => p.go(0, count)} data-testid="present-restart">
                ↺ 처음부터
              </button>
            )}
            <button className={`${pill} ${p.auto ? 'bg-[var(--hi)] text-[var(--hi-fg)]' : 'bg-white/15 hover:bg-white/25'}`} onClick={p.toggleAuto} data-testid="present-auto">
              {p.auto ? '❚❚ 자동 멈춤' : '⟳ 자동 재생'}
            </button>
            <button className={`${pill} bg-white/15 hover:bg-white/25`} onClick={() => setNight(!night)}>
              {night ? '☀ 낮' : '🌙 밤'}
            </button>
            <div className="ml-auto hidden gap-1.5 sm:flex">
              {steps.map((sp, k) => (
                <button key={k} title={sp.title} onClick={() => p.go(k, count)} className="pointer-events-auto h-2 rounded-full transition-all" style={{ width: k === p.i ? 22 : 8, background: k === p.i ? 'var(--hi)' : 'rgba(255,255,255,0.45)' }} />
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
        <button key={c.id} onClick={() => go(c.id)} className={`rounded-lg px-2.5 py-1.5 text-[13px] font-semibold sm:px-3 ${preset === c.id ? 'bg-[var(--accent)] text-white' : 'text-[var(--text)]'}`} data-testid={`cam-${c.id}`}>
          {c.label}
        </button>
      ))}
    </div>
  );
}

/** Rray 패키지 버튼: 누르면 그 자리에 딱 세팅(다시 누르면 빠짐) */
function PackageBar({ mobile }: { mobile: boolean }) {
  const items = useSalon((s) => s.project.items);
  const toggle = useSalon((s) => s.pressPkg);
  const all = PACKAGES.every((p) => hasPkg(items, p.id));
  return (
    <div className={`pointer-events-auto flex items-center gap-1.5 ${mobile ? 'max-w-full overflow-x-auto px-2 pb-1' : 'flex-wrap justify-center rounded-2xl border border-[var(--border)] bg-[var(--panel)]/95 p-1.5 shadow-md backdrop-blur'}`} data-testid="pkg-bar">
      {!mobile && <span className="px-1.5 text-[11px] font-bold tracking-[0.12em] text-[var(--accent)]">RRAY 세팅</span>}
      {PACKAGES.map((p) => {
        const on = hasPkg(items, p.id);
        return (
          <button
            key={p.id}
            onClick={() => toggle(p.id)}
            title={p.desc}
            className={`shrink-0 rounded-full border px-3 py-1.5 text-[13px] font-semibold transition ${on ? 'border-transparent [background:var(--pkg-on)] text-[var(--pkg-on-fg)] shadow-sm' : 'border-[var(--border)] bg-[var(--panel)] text-[var(--text)] hover:border-[var(--accent)]'}`}
            style={p.id === 'spa' ? { fontFamily: '"Snell Roundhand","Segoe Script","Brush Script MT",cursive', fontWeight: 700 } : undefined}
            data-testid={`pkg-${p.id}`}
          >
            {on ? '✓ ' : '＋ '}
            {p.name}
          </button>
        );
      })}
      <button onClick={() => toggle('all')} className="shrink-0 rounded-full px-3 py-1.5 text-[12px] font-semibold text-[var(--muted)] hover:text-[var(--accent)]" data-testid={all ? 'pkg-none' : 'pkg-all'}>
        {all ? '모두 빼기' : '전체 세팅'}
      </button>
    </div>
  );
}

const PLACE_KINDS: { kind: Kind; label: string; icon: string }[] = [
  { kind: 'poster', label: '액자', icon: '🖼' },
  { kind: 'sheet', label: '시트지', icon: '🟥' },
  { kind: 'ledPanel', label: 'LED 화면', icon: '📺' },
  { kind: 'neon', label: '네온 글자', icon: '💡' },
];

/** 걸어보기 도구: 벽에 붙일 것 고르기 + 이동 버튼 */
function WalkBar({ mobile }: { mobile: boolean }) {
  const placing = useWalk((s) => s.placing);
  const setPlacing = useWalk((s) => s.setPlacing);
  const go = useSalon((s) => s.goCamera);
  const file = useRef<HTMLInputElement>(null);
  const onFile = async (f: File | undefined) => {
    if (!f) return;
    const { src, aspect } = await readImage(f);
    // 긴 변 90cm 액자
    const w = aspect >= 1 ? 0.9 : 0.9 * aspect;
    const h = aspect >= 1 ? 0.9 / aspect : 0.9;
    setPlacing({ kind: 'poster', image: src, size: { w: Math.round(w * 100) / 100, d: 0.02, h: Math.round(h * 100) / 100 }, name: '내 사진 액자', label: '내 사진 액자' });
  };
  const btn = 'shrink-0 rounded-xl px-3 py-2 text-[13px] font-semibold transition';
  return (
    <div className="pointer-events-none flex flex-col items-center gap-2">
      {placing ? (
        <div className="pointer-events-auto flex items-center gap-2 rounded-full bg-[var(--accent)] px-4 py-2 text-[13px] font-bold text-white shadow-lg" data-testid="placing-hint">
          👆 {placing.label} — 붙일 벽을 누르세요
          <button className="rounded-full bg-white/25 px-2 py-0.5 text-[12px]" onClick={() => setPlacing(null)}>
            취소
          </button>
        </div>
      ) : (
        !mobile && <p className="rounded-full bg-black/45 px-3 py-1 text-[12px] text-white">드래그: 둘러보기 · 더블클릭: 그 자리로 이동 · 방향키/WASD: 걷기 · 휠: 확대</p>
      )}
      <div className={`pointer-events-auto flex items-center gap-1 rounded-2xl border border-[var(--border)] bg-[var(--panel)]/95 p-1.5 shadow-md backdrop-blur ${mobile ? 'max-w-[calc(100vw-16px)] overflow-x-auto' : ''}`} data-testid="walk-bar">
        {PLACE_KINDS.map((k) => (
          <button key={k.kind} className={`${btn} ${placing?.kind === k.kind && !placing.image ? 'bg-[var(--accent)] text-white' : 'hover:bg-[var(--accent-soft)]'}`} onClick={() => setPlacing({ kind: k.kind, label: k.label })} data-testid={`walk-place-${k.kind}`}>
            {k.icon} {k.label}
          </button>
        ))}
        <button className={`${btn} ${placing?.image ? 'bg-[var(--accent)] text-white' : 'hover:bg-[var(--accent-soft)]'}`} onClick={() => file.current?.click()} data-testid="walk-photo">
          📷 내 사진
        </button>
        <input ref={file} type="file" accept="image/*" className="hidden" onChange={(e) => (onFile(e.target.files?.[0]), (e.target.value = ''))} data-testid="walk-photo-file" />
        <span className="mx-1 h-6 w-px shrink-0 bg-[var(--border)]" />
        <button className={`${btn} hover:bg-[var(--accent-soft)]`} onClick={() => walkApi.turn(30)} aria-label="왼쪽으로 돌기">
          ↶
        </button>
        <button className={`${btn} hover:bg-[var(--accent-soft)]`} onClick={() => walkApi.step(0.9)} data-testid="walk-forward">
          ▲ 앞으로
        </button>
        <button className={`${btn} hover:bg-[var(--accent-soft)]`} onClick={() => walkApi.turn(-30)} aria-label="오른쪽으로 돌기">
          ↷
        </button>
        <button className={`${btn} text-[var(--muted)] hover:text-[var(--accent)]`} onClick={() => go('overview')} data-testid="walk-exit">
          ✕ 나가기
        </button>
      </div>
    </div>
  );
}

function OrbitHint() {
  const walk = useSalon((s) => s.camera.preset === 'walk');
  if (walk) return null;
  return <p className="pointer-events-none absolute left-3 top-16 text-[11px] text-[var(--muted)]">드래그: 회전 · 오른쪽 드래그: 이동 · 휠: 확대 · 물건을 끌어 옮기기</p>;
}

/** 3D 위에 뜨는 도구: 걸어보기 중이면 걸어보기 도구, 아니면 패키지 버튼 */
function Overlay({ mobile }: { mobile: boolean }) {
  const walk = useSalon((s) => s.camera.preset === 'walk');
  return (
    <div className={`pointer-events-none absolute inset-x-0 flex justify-center ${mobile ? 'bottom-2' : 'bottom-4'}`}>
      {walk ? <WalkBar mobile={mobile} /> : <PackageBar mobile={mobile} />}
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
          <OrbitHint />
          <Overlay mobile={false} />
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
        {!panel && <Overlay mobile />}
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

/** 발표용: 세팅 버튼을 누르면 무엇을 세팅하는지 화면 가운데에 크게 보여 주고, 한 번 더 누르면 세팅 */
function PkgConfirm() {
  const ask = useSalon((s) => s.askPkg);
  const confirm = useSalon((s) => s.confirmPkg);
  const cancel = useSalon((s) => s.cancelPkg);
  useEffect(() => {
    if (!ask) return;
    const on = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cancel();
      else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        confirm();
      }
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [ask, confirm, cancel]);
  if (!ask) return null;
  const all = ask === 'all';
  const def = all ? null : pkgDef(ask);
  const idx = all ? -1 : PACKAGES.findIndex((p) => p.id === ask);
  const name = all ? '전체 세팅' : def!.name;
  const parts = all ? PACKAGES.map((p) => p.name) : def!.desc.split(/[·+]/).map((t) => t.trim()).filter(Boolean);
  const spa = ask === 'spa';
  return (
    <div className="pkg-ask fixed inset-0 z-[60] flex items-center justify-center bg-black/45 p-6 backdrop-blur-[3px]" onClick={cancel} data-testid="pkg-ask">
      <button
        onClick={(e) => {
          e.stopPropagation();
          confirm();
        }}
        className="pkg-ask-card relative w-full max-w-[640px] rounded-[32px] px-10 py-12 text-center shadow-2xl"
        style={{ background: 'var(--panel)', color: 'var(--text)', border: '1px solid var(--border)' }}
        data-testid="pkg-confirm"
      >
        <div className="text-[13px] font-bold tracking-[0.3em] text-[var(--accent)]">RRAY 세팅{idx >= 0 ? ` · ${String(idx + 1).padStart(2, '0')}` : ''}</div>
        <div className="mx-auto mt-4 h-[3px] w-14 rounded-full" style={{ background: 'var(--hi)' }} />
        <div
          className="mt-6 text-[44px] font-black leading-tight tracking-tight sm:text-[64px]"
          style={spa ? { fontFamily: '"Snell Roundhand","Segoe Script","Brush Script MT",cursive', fontWeight: 700 } : undefined}
        >
          {name}
        </div>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          {parts.map((t) => (
            <span key={t} className="rounded-full px-3.5 py-1.5 text-[15px] font-semibold" style={{ background: 'var(--accent-soft)' }}>
              {t}
            </span>
          ))}
        </div>
        <div className="pkg-ask-go mx-auto mt-10 inline-flex items-center gap-2 rounded-full px-9 py-4 text-[20px] font-extrabold shadow-lg" style={{ background: 'var(--pkg-on)', color: 'var(--pkg-on-fg)' }}>
          ✓ 세팅하기
        </div>
        <div className="mt-4 text-[12px] text-[var(--muted)]">카드를 한 번 더 누르면 세팅돼요 · 바깥을 누르면 취소</div>
      </button>
    </div>
  );
}

export default function App() {
  const mobile = useIsMobile();
  // 브랜드 톤 → 화면 포인트 색(CSS 변수)
  const tone = moodOf(useSalon((s) => s.project.mood)).id;
  useEffect(() => {
    document.documentElement.dataset.tone = tone;
  }, [tone]);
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
      {!presenting && <PkgConfirm />}
    </>
  );
}
