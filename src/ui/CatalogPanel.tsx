// 가구 카탈로그: 검색 + 분류 탭 + 사려는 물건 직접 입력. 탭하면 화면 가운데에 놓인다(PC는 끌어다 놓기도 가능)
import { useMemo, useState } from 'react';
import { CATALOG, CATEGORIES, CUSTOM_ID } from '../data/catalog';
import { mToCm } from '../lib/units';
import { addAtView } from './addAtView';
import { PhotoForm } from './PhotoForm';

function CustomForm({ onDone }: { onDone?: () => void }) {
  const [name, setName] = useState('');
  const [w, setW] = useState('');
  const [d, setD] = useState('');
  const [h, setH] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const submit = () => {
    const nums = [w, d, h].map(Number);
    if (nums.some((n) => !Number.isInteger(n) || n < 1 || n > 500)) {
      setErr('가로·세로·높이를 1~500 사이 cm 정수로 입력해 주세요');
      return;
    }
    addAtView(CUSTOM_ID, { name: name.trim() || '사려는 물건', size: { w: nums[0] / 100, d: nums[1] / 100, h: nums[2] / 100 } });
    setErr(null);
    setName('');
    onDone?.();
  };
  const field = (v: string, set: (s: string) => void, label: string) => (
    <label className="flex flex-1 flex-col text-[11px] text-[var(--muted)]">
      {label}
      <input type="number" inputMode="numeric" value={v} onChange={(e) => set(e.target.value)} placeholder="cm" className="mt-0.5 h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--input)] px-2 text-sm text-[var(--text)] outline-none focus:border-[var(--accent)]" data-custom={label} />
    </label>
  );
  return (
    <div className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--subtle)] p-3" data-testid="custom-form">
      <p className="text-[13px] font-bold">이거 사면 들어갈까? 📦</p>
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder="이름 (예: 이케아 서랍장)" className="h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--input)] px-2 text-sm outline-none focus:border-[var(--accent)]" data-custom="이름" />
      <div className="flex gap-2">
        {field(w, setW, '가로 W')}
        {field(d, setD, '세로 D')}
        {field(h, setH, '높이 H')}
      </div>
      {err && <p className="text-[12px] text-[var(--danger)]">{err}</p>}
      <button className="btn btn-accent w-full" onClick={submit}>
        배치해 보기
      </button>
    </div>
  );
}

export function CatalogPanel({ onPicked }: { onPicked?: () => void }) {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<string>('전체');
  const [custom, setCustom] = useState(false);
  const [photo, setPhoto] = useState(false);
  const list = useMemo(
    () => CATALOG.filter((i) => (cat === '전체' || i.category === cat) && (!q || i.name.includes(q) || i.tags.some((t) => t.includes(q)) || i.category.includes(q))),
    [q, cat],
  );
  return (
    <div className="flex flex-col gap-3 pb-6" data-testid="catalog">
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="가구 검색 (예: 소파, 책상)" className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--input)] px-3 text-sm outline-none focus:border-[var(--accent)]" />
      <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
        {['전체', ...CATEGORIES].map((c) => (
          <button key={c} onClick={() => setCat(c)} className={`h-9 shrink-0 rounded-full px-3 text-[12px] font-semibold ${cat === c ? 'bg-[var(--text)] text-[var(--panel)]' : 'bg-[var(--subtle)] text-[var(--muted)]'}`}>
            {c}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button onClick={() => { setCustom((v) => !v); setPhoto(false); }} className={`btn w-full px-2 text-[12.5px] ${custom ? 'btn-accent' : 'border-dashed'}`} aria-expanded={custom}>
          ＋ 치수로 입력
        </button>
        <button onClick={() => { setPhoto((v) => !v); setCustom(false); }} className={`btn w-full px-2 text-[12.5px] ${photo ? 'btn-accent' : 'border-dashed'}`} aria-expanded={photo} data-testid="photo-toggle">
          📷 사진으로 만들기
        </button>
      </div>
      {custom && <CustomForm onDone={onPicked} />}
      {photo && <PhotoForm onDone={onPicked} />}
      <div className="grid grid-cols-2 gap-2">
        {list.map((i) => (
          <button
            key={i.id}
            draggable
            onDragStart={(e) => e.dataTransfer.setData('text/catalog-id', i.id)}
            onClick={() => {
              addAtView(i.id);
              onPicked?.();
            }}
            className="flex min-h-16 flex-col items-start justify-center rounded-xl border border-[var(--border)] bg-[var(--panel)] px-3 py-2 text-left transition-colors hover:border-[var(--accent)] active:bg-[var(--subtle)]"
            data-catalog={i.id}
          >
            <span className="text-[13px] font-semibold leading-tight">{i.name}</span>
            <span className="mt-0.5 text-[11px] tabular-nums text-[var(--muted)]">
              {mToCm(i.defaultSize.w)}×{mToCm(i.defaultSize.d)}×{mToCm(i.defaultSize.h)}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
