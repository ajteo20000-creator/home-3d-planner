// 선택한 가구 속성: 이름·치수(cm)·회전·층·잠금·보유/구매예정·가격·링크·메모
import { useState } from 'react';
import { catalogById, FRAME_LABEL, type FrameOption } from '../data/catalog';
import { deriveFloorplan } from '../lib/floorplanGeometry';
import { fixturesFor, loftFixtures, LEVEL_NAME } from '../lib/levels';
import { mToCm } from '../lib/units';
import { useAppStore } from '../store/useAppStore';
import { useChecks } from '../store/useChecks';
import { Segmented } from './Controls';

function CmInput({ label, value, onCommit, disabled }: { label: string; value: number; onCommit: (m: number) => void; disabled?: boolean }) {
  const [draft, setDraft] = useState<string | null>(null);
  const [err, setErr] = useState(false);
  const commit = () => {
    if (draft === null) return;
    const n = Number(draft);
    if (Number.isInteger(n) && n >= 1 && n <= 600) {
      setErr(false);
      if (n !== mToCm(value)) onCommit(n / 100);
    } else setErr(true);
    setDraft(null);
  };
  return (
    <label className="flex flex-1 flex-col text-[11px] text-[var(--muted)]">
      {label}
      <input
        type="number"
        inputMode="numeric"
        disabled={disabled}
        value={draft ?? String(mToCm(value))}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        className={`mt-0.5 h-11 w-full rounded-lg border bg-[var(--input)] px-2 text-right text-sm tabular-nums text-[var(--text)] outline-none focus:border-[var(--accent)] disabled:opacity-50 ${err ? 'border-[var(--danger)]' : 'border-[var(--border)]'}`}
        data-size={label}
      />
    </label>
  );
}

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="space-y-2">
    <h3 className="text-[12px] font-bold text-[var(--muted)]">{title}</h3>
    {children}
  </section>
);

function FixtureInfo({ id }: { id: string }) {
  const fp = useAppStore((s) => s.floorplan);
  const d = deriveFloorplan(fp);
  const s = [...fixturesFor(fp, d), ...loftFixtures(fp, d)].find((f) => f.id === id);
  if (!s) return null;
  return (
    <div className="space-y-2" data-testid="inspector">
      <p className="text-base font-bold">🔒 {s.name}</p>
      <p className="text-sm tabular-nums text-[var(--muted)]">
        {mToCm(s.rect.x1 - s.rect.x0)} × {mToCm(s.rect.z1 - s.rect.z0)}
        {s.y1 !== undefined && s.y0 !== undefined && ` × ${mToCm(s.y1 - s.y0)}`} cm
      </p>
      <p className="text-[13px] text-[var(--muted)]">집에 붙어 있는 고정물이라 움직일 수 없어요. 크기는 '도면 설정'에서 바꿀 수 있어요.</p>
    </div>
  );
}

export function Inspector() {
  const selectedId = useAppStore((s) => s.selectedId);
  const it = useAppStore((s) => s.design.items.find((i) => i.id === s.selectedId));
  const update = useAppStore((s) => s.updateItem);
  const rotate = useAppStore((s) => s.rotateItem);
  const dup = useAppStore((s) => s.duplicateItem);
  const remove = useAppStore((s) => s.removeItem);
  const moveToLevel = useAppStore((s) => s.moveToLevel);
  const setBedOption = useAppStore((s) => s.setBedOption);
  const issues = useChecks();

  if (selectedId?.startsWith('fixture:')) return <FixtureInfo id={selectedId.slice(8)} />;
  if (!it) {
    return <p className="text-[13px] leading-relaxed text-[var(--muted)]">가구를 탭하면 여기서 크기·회전·메모를 바꿀 수 있어요.</p>;
  }
  const cat = catalogById(it.catalogId);
  const mine = issues.filter((i) => i.itemId === it.id);
  const locked = !!it.locked;

  return (
    <div className="space-y-5 pb-6" data-testid="inspector">
      <input
        value={it.name}
        onChange={(e) => update(it.id, { name: e.target.value })}
        className="h-11 w-full rounded-lg border border-transparent bg-transparent px-1 text-lg font-bold outline-none hover:border-[var(--border)] focus:border-[var(--accent)]"
        aria-label="이름"
      />
      {mine.length > 0 && (
        <ul className="space-y-1 rounded-xl bg-[var(--danger-soft)] p-3 text-[13px] text-[var(--danger)]">
          {mine.map((i) => (
            <li key={i.id}>● {i.message}</li>
          ))}
        </ul>
      )}
      <Section title="크기 (cm)">
        <div className="flex gap-2">
          <CmInput label="가로 W" value={it.size.w} disabled={locked || !cat.resizable} onCommit={(w) => update(it.id, { size: { ...it.size, w } })} />
          <CmInput label="세로 D" value={it.size.d} disabled={locked || !cat.resizable} onCommit={(d) => update(it.id, { size: { ...it.size, d } })} />
          <CmInput label="높이 H" value={it.size.h} disabled={locked || !cat.resizable || cat.bedOptions} onCommit={(h) => update(it.id, { size: { ...it.size, h } })} />
        </div>
        {cat.bedOptions && (
          <div className="space-y-2 pt-1">
            <Segmented<FrameOption>
              label="프레임"
              value={it.options?.frame ?? 'none'}
              onChange={(frame) => setBedOption(it.id, { frame })}
              options={(Object.keys(FRAME_LABEL) as FrameOption[]).map((k) => ({ value: k, label: FRAME_LABEL[k] }))}
            />
            <label className="flex min-h-11 items-center justify-between text-[13px]">
              토퍼 8cm 올리기
              <input type="checkbox" checked={!!it.options?.topper} onChange={(e) => setBedOption(it.id, { topper: e.target.checked })} className="h-5 w-5 accent-[var(--accent)]" />
            </label>
          </div>
        )}
      </Section>
      <Section title={`회전 ${Math.round(it.rotationDeg)}°`}>
        <div className="flex items-center gap-2">
          <button className="btn" disabled={locked} onClick={() => rotate(it.id, -90)} aria-label="왼쪽으로 90도">
            ⟲ 90°
          </button>
          <input
            type="range"
            min={0}
            max={359}
            step={1}
            disabled={locked}
            value={Math.round(it.rotationDeg)}
            onChange={(e) => update(it.id, { rotationDeg: Number(e.target.value) })}
            className="flex-1 accent-[var(--accent)]"
            aria-label="회전 미세 조정"
          />
          <button className="btn" disabled={locked} onClick={() => rotate(it.id, 90)} aria-label="오른쪽으로 90도">
            90° ⟳
          </button>
        </div>
      </Section>
      <Section title="층">
        <Segmented value={it.level} label="층" onChange={(l) => !locked && moveToLevel(it.id, l)} options={[{ value: 'ground', label: LEVEL_NAME.ground }, { value: 'loft', label: LEVEL_NAME.loft }]} />
      </Section>
      <Section title="쇼핑">
        <Segmented value={it.owned ? 'owned' : 'buy'} label="보유 여부" onChange={(v) => update(it.id, { owned: v === 'owned' })} options={[{ value: 'owned', label: '이미 있음' }, { value: 'buy', label: '구매 예정' }]} />
        <div className="flex gap-2">
          <label className="flex min-w-0 flex-1 flex-col text-[11px] text-[var(--muted)]">
            가격(원)
            <input type="number" inputMode="numeric" value={it.price ?? ''} onChange={(e) => update(it.id, { price: e.target.value === '' ? undefined : Math.max(0, Math.round(Number(e.target.value))) })} className="mt-0.5 h-11 w-full min-w-0 rounded-lg border border-[var(--border)] bg-[var(--input)] px-2 text-sm text-[var(--text)] outline-none focus:border-[var(--accent)]" />
          </label>
          <label className="flex min-w-0 flex-[2] flex-col text-[11px] text-[var(--muted)]">
            구매 링크
            <input type="url" value={it.link ?? ''} onChange={(e) => update(it.id, { link: e.target.value || undefined })} placeholder="https://" className="mt-0.5 h-11 w-full min-w-0 rounded-lg border border-[var(--border)] bg-[var(--input)] px-2 text-sm text-[var(--text)] outline-none focus:border-[var(--accent)]" />
          </label>
        </div>
        <textarea value={it.memo ?? ''} onChange={(e) => update(it.id, { memo: e.target.value || undefined })} placeholder="메모" rows={2} className="w-full rounded-lg border border-[var(--border)] bg-[var(--input)] p-2 text-sm outline-none focus:border-[var(--accent)]" />
      </Section>
      <div className="grid grid-cols-3 gap-2">
        <button className="btn" onClick={() => dup(it.id)}>
          복제
        </button>
        <button className={`btn ${locked ? 'btn-accent' : ''}`} onClick={() => update(it.id, { locked: !locked })} aria-pressed={locked}>
          {locked ? '🔒 잠김' : '잠금'}
        </button>
        <button className="btn text-[var(--danger)]" disabled={locked} onClick={() => remove(it.id)}>
          삭제
        </button>
      </div>
    </div>
  );
}
