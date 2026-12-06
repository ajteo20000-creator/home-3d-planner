// 사진으로 물건 만들기: 쇼핑몰(오늘의집 등) 상품 사진 + 치수 → 실제 크기로 3D에 세운다
import { useEffect, useRef, useState } from 'react';
import { PHOTO_ID } from '../data/catalog';
import { processPhoto, type ProcessedPhoto } from '../lib/photo';
import { useAppStore } from '../store/useAppStore';
import { addAtView } from './addAtView';
import { Segmented } from './Controls';

const inputCls = 'mt-0.5 h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--input)] px-2 text-sm text-[var(--text)] outline-none focus:border-[var(--accent)]';

export function PhotoForm({ onDone }: { onDone?: () => void }) {
  const [ph, setPh] = useState<ProcessedPhoto | null>(null);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState('');
  const [link, setLink] = useState('');
  const [w, setW] = useState('');
  const [d, setD] = useState('');
  const [h, setH] = useState('');
  const [mode, setMode] = useState<'cutout' | 'box'>('cutout');
  const [err, setErr] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const take = async (file: Blob | null | undefined) => {
    if (!file || !file.type.startsWith('image/')) return;
    setBusy(true);
    setErr(null);
    try {
      const p = await processPhoto(file);
      setPh(p);
      setMode(p.bgRemoved ? 'cutout' : 'box');
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  // PC: 이 칸이 열려 있는 동안 Ctrl+V로 붙여넣은 사진을 받는다
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const f = [...(e.clipboardData?.files ?? [])].find((x) => x.type.startsWith('image/'));
      if (f) {
        e.preventDefault();
        void take(f);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, []);

  // 높이를 비워 두면 사진 비율로 계산
  const wn = Number(w);
  const autoH = ph && wn > 0 ? Math.round(wn / ph.aspect) : null;

  const submit = () => {
    if (!ph) return setErr('먼저 사진을 올려 주세요');
    const W = Number(w), D = d === '' ? Math.min(60, Math.max(5, Math.round(W * 0.5))) : Number(d), H = h === '' ? autoH ?? 0 : Number(h);
    if (![W, D, H].every((n) => Number.isInteger(n) && n >= 1 && n <= 500)) return setErr('가로·세로·높이를 1~500 사이 cm 정수로 입력해 주세요');
    const id = addAtView(PHOTO_ID, { name: name.trim() || '사진 물건', size: { w: W / 100, d: D / 100, h: H / 100 }, photo: { src: ph.src, mode, avg: ph.avg } });
    if (link.trim()) useAppStore.getState().updateItem(id, { link: link.trim() });
    setErr(null);
    onDone?.();
  };

  return (
    <div className="space-y-2.5 rounded-xl border border-[var(--border)] bg-[var(--subtle)] p-3" data-testid="photo-form">
      <p className="text-[13px] font-bold">사진으로 물건 만들기 📷</p>
      <p className="text-[12px] leading-relaxed text-[var(--muted)]">오늘의집·쇼핑몰 상품 사진을 저장(또는 캡처)해서 올리고 치수를 넣으면, 그 크기 그대로 방에 세워져요. 흰 배경은 자동으로 지워요.</p>
      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => void take(e.target.files?.[0])} data-testid="photo-file" />
      <button
        onClick={() => fileRef.current?.click()}
        className="flex min-h-28 w-full items-center justify-center rounded-xl border border-dashed border-[var(--border)] bg-[var(--panel)] p-2 text-[13px] text-[var(--muted)]"
        style={ph ? { backgroundImage: 'linear-gradient(45deg,#e9ebee 25%,transparent 25%,transparent 75%,#e9ebee 75%),linear-gradient(45deg,#e9ebee 25%,transparent 25%,transparent 75%,#e9ebee 75%)', backgroundSize: '16px 16px', backgroundPosition: '0 0,8px 8px' } : undefined}
      >
        {busy ? '사진 정리 중…' : ph ? <img src={ph.src} alt="올린 사진" className="max-h-40 max-w-full object-contain" /> : <span>사진 고르기<br /><span className="text-[11px]">(PC는 Ctrl+V로 붙여넣기)</span></span>}
      </button>
      {ph && (
        <>
          <p className="text-[11px] text-[var(--muted)]">{ph.bgRemoved ? '✓ 배경을 지웠어요' : '배경이 단색이 아니라서 그대로 썼어요 → "상자" 추천'}</p>
          <Segmented<'cutout' | 'box'> label="모양" value={mode} onChange={setMode} options={[{ value: 'cutout', label: '사진 세우기' }, { value: 'box', label: '상자에 붙이기' }]} />
        </>
      )}
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder="이름 (예: 원목 수납장)" className={inputCls} data-photo="이름" />
      <div className="flex gap-2">
        <label className="flex flex-1 flex-col text-[11px] text-[var(--muted)]">
          가로 W
          <input type="number" inputMode="numeric" value={w} onChange={(e) => setW(e.target.value)} placeholder="cm" className={inputCls} data-photo="가로" />
        </label>
        <label className="flex flex-1 flex-col text-[11px] text-[var(--muted)]">
          세로(깊이) D
          <input type="number" inputMode="numeric" value={d} onChange={(e) => setD(e.target.value)} placeholder="cm" className={inputCls} data-photo="세로" />
        </label>
        <label className="flex flex-1 flex-col text-[11px] text-[var(--muted)]">
          높이 H
          <input type="number" inputMode="numeric" value={h} onChange={(e) => setH(e.target.value)} placeholder={autoH ? `${autoH}` : 'cm'} className={inputCls} data-photo="높이" />
        </label>
      </div>
      {autoH && h === '' && <p className="text-[11px] text-[var(--muted)]">높이를 비워 두면 사진 비율로 {autoH}cm로 만들어요.</p>}
      <input type="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="상품 링크 (선택, 나중에 쇼핑 목록에서 열기)" className={inputCls} />
      {err && <p className="text-[12px] text-[var(--danger)]">{err}</p>}
      <button className="btn btn-accent w-full" onClick={submit} disabled={busy}>
        배치해 보기
      </button>
    </div>
  );
}
