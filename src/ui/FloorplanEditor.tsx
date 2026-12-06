// 도면 설정 패널: 모든 치수를 cm 입력칸으로 노출, 추정값 배지, 초기화, 도면 내보내기/불러오기, 도면 사진 겹쳐 보기
import * as Dialog from '@radix-ui/react-dialog';
import { useMemo, useRef, useState } from 'react';
import { FLOORPLAN_FIELDS, getPath, type FloorplanField } from '../data/floorplan';
import { deriveFloorplan } from '../lib/floorplanGeometry';
import { mToCm } from '../lib/units';
import { migrate, SCHEMA_VERSION } from '../store/persistence';
import { useAppStore } from '../store/useAppStore';

function FieldRow({ f }: { f: FloorplanField }) {
  const value = useAppStore((s) => getPath(s.floorplan, f.path) as number);
  const confirmed = useAppStore((s) => !!s.confirmed[f.path]);
  const setField = useAppStore((s) => s.setField);
  const isCount = f.unit === '단';
  const shown = isCount ? value : mToCm(value);
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const min = isCount ? f.min : mToCm(f.min);
  const max = isCount ? f.max : mToCm(f.max);

  const commit = () => {
    if (draft === null) return;
    const n = Number(draft);
    if (!Number.isInteger(n)) setError('정수로 입력해 주세요');
    else if (n < min || n > max) setError(`${min}~${max} 사이로 입력해 주세요`);
    else {
      setError(null);
      if (n !== shown) setField(f.path, isCount ? n : n / 100);
    }
    setDraft(null);
  };

  return (
    <label className="flex items-center gap-2 py-1.5">
      <span className="flex-1 text-[13px] leading-tight">
        {f.label}
        {f.assumed && !confirmed && (
          <span className="ml-1.5 inline-block rounded-full bg-[var(--accent-soft)] px-1.5 py-px align-middle text-[10px] font-semibold text-[var(--accent)]" data-testid="assumed-badge">
            추정값
          </span>
        )}
        {error && <span className="block text-[11px] text-[var(--danger)]">{error}</span>}
      </span>
      <span className="flex items-center gap-1">
        <input
          type="number"
          inputMode="numeric"
          step={1}
          data-field={f.path}
          className={`h-11 w-20 rounded-lg border bg-[var(--input)] px-2 text-right text-sm tabular-nums outline-none focus:border-[var(--accent)] ${error ? 'border-[var(--danger)]' : 'border-[var(--border)]'}`}
          value={draft ?? String(shown)}
          onChange={(e) => {
            setDraft(e.target.value);
            setError(null);
          }}
          onBlur={commit}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        />
        <span className="w-5 text-xs text-[var(--muted)]">{isCount ? '단' : 'cm'}</span>
      </span>
    </label>
  );
}

function download(name: string, text: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function OverlayControls() {
  const overlay = useAppStore((s) => s.overlay);
  const setOverlay = useAppStore((s) => s.setOverlay);
  const setViewMode = useAppStore((s) => s.setViewMode);
  const slider = (key: 'opacity' | 'scale' | 'dx' | 'dz' | 'rotation', label: string, min: number, max: number, step: number) => (
    <label className="flex items-center gap-2 text-[13px]">
      <span className="w-16">{label}</span>
      <input type="range" min={min} max={max} step={step} value={overlay[key]} onChange={(e) => setOverlay({ [key]: Number(e.target.value) })} className="flex-1 accent-[var(--accent)]" />
      <span className="w-10 text-right text-xs tabular-nums text-[var(--muted)]">{overlay[key]}</span>
    </label>
  );
  return (
    <div className="space-y-2">
      <label className="flex min-h-11 items-center justify-between text-[13px]">
        도면 사진 겹쳐 보기 (2D)
        <input
          type="checkbox"
          checked={overlay.show}
          onChange={(e) => {
            setOverlay({ show: e.target.checked });
            if (e.target.checked) setViewMode('2d');
          }}
          className="h-5 w-5 accent-[var(--accent)]"
        />
      </label>
      {overlay.show && (
        <div className="space-y-1.5">
          {slider('opacity', '투명도', 0.1, 1, 0.05)}
          {slider('scale', '크기', 0.3, 3, 0.01)}
          {slider('dx', '좌우', -300, 300, 1)}
          {slider('dz', '위아래', -300, 300, 1)}
          {slider('rotation', '회전', -20, 20, 0.5)}
        </div>
      )}
    </div>
  );
}

export function FloorplanEditor() {
  const fp = useAppStore((s) => s.floorplan);
  const confirmed = useAppStore((s) => s.confirmed);
  const resetFloorplan = useAppStore((s) => s.resetFloorplan);
  const replaceFloorplan = useAppStore((s) => s.replaceFloorplan);
  const d = useMemo(() => deriveFloorplan(fp), [fp]);
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const groups = useMemo(() => [...new Set(FLOORPLAN_FIELDS.map((f) => f.group))], []);
  const assumedLeft = FLOORPLAN_FIELDS.filter((f) => f.assumed && !confirmed[f.path]).length;

  return (
    <div className="space-y-4 pb-6" data-testid="floorplan-editor">
      <p className="text-[13px] leading-relaxed text-[var(--muted)]">
        치수를 바꾸면 3D·2D가 바로 다시 그려집니다. <b className="text-[var(--accent)]">추정값</b> 배지는 실측 전 가정값이에요. 실측해서 고치면
        배지가 사라집니다. (남은 추정값 {assumedLeft}개)
      </p>
      {d.issues.length > 0 && (
        <ul className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-[13px] text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200">
          {d.issues.map((i) => (
            <li key={i}>⚠ {i}</li>
          ))}
        </ul>
      )}
      <div className="rounded-xl bg-[var(--subtle)] p-3 text-[12px] leading-relaxed text-[var(--muted)]">
        계산값 · 화장실 깊이 {mToCm(d.bathroomDepth)} · 주방 깊이 {mToCm(d.W - d.kitchenX0)} · 계단열 폭 {mToCm(d.W - d.stairX0)} · 복층 왼쪽 수납{' '}
        {mToCm(d.leftStorageWidth)} · 복층 끝 {mToCm(d.loftZ1)} · 복층 바닥 높이 {mToCm(d.loftFloorY)} · 계단 단 높이 {mToCm(d.rise)}
      </div>
      {groups.map((g) => (
        <section key={g}>
          <h3 className="mb-1 flex items-center gap-2 text-[13px] font-bold">
            <span className="h-3 w-1 rounded-full bg-[var(--accent)]" />
            {g}
          </h3>
          <div className="divide-y divide-[var(--border)]">
            {FLOORPLAN_FIELDS.filter((f) => f.group === g).map((f) => (
              <FieldRow key={f.path} f={f} />
            ))}
          </div>
        </section>
      ))}
      <section className="space-y-2">
        <h3 className="flex items-center gap-2 text-[13px] font-bold">
          <span className="h-3 w-1 rounded-full bg-[var(--accent)]" />
          도면 사진
        </h3>
        <OverlayControls />
      </section>
      <section className="grid grid-cols-3 gap-2">
        <button className="btn" onClick={() => download('우리집-도면.json', JSON.stringify({ schemaVersion: SCHEMA_VERSION, floorplan: fp, confirmed }, null, 2))}>
          도면 내보내기
        </button>
        <button className="btn" onClick={() => fileRef.current?.click()}>
          도면 불러오기
        </button>
        <Dialog.Root>
          <Dialog.Trigger asChild>
            <button className="btn">초기화</button>
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-50 bg-black/30" />
            <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[min(90vw,360px)] -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-[var(--panel)] p-5 shadow-xl">
              <Dialog.Title className="text-base font-bold">도면을 기본값으로 되돌릴까요?</Dialog.Title>
              <Dialog.Description className="mt-2 text-sm text-[var(--muted)]">입력한 실측값이 모두 처음 가정값으로 돌아갑니다. 되돌리기(↶)로 취소할 수 있어요.</Dialog.Description>
              <div className="mt-4 flex justify-end gap-2">
                <Dialog.Close asChild>
                  <button className="btn">취소</button>
                </Dialog.Close>
                <Dialog.Close asChild>
                  <button className="btn btn-accent" onClick={resetFloorplan}>
                    되돌리기
                  </button>
                </Dialog.Close>
              </div>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </section>
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          try {
            const m = migrate(JSON.parse(await file.text()));
            if (!m) throw new Error();
            replaceFloorplan(m.floorplan, m.confirmed);
            setMsg('도면을 불러왔어요.');
          } catch {
            setMsg('도면 파일 형식이 맞지 않아요.');
          }
          e.target.value = '';
        }}
      />
      {msg && <p className="text-[13px] text-[var(--muted)]">{msg}</p>}
    </div>
  );
}
