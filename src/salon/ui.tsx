// 미용실 시안 UI: 물건 추가(카탈로그) · 선택한 물건 설정 · 매장 설정
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { FLOOR_FINISHES, WALL_PALETTE, type FloorFinishId } from '../data/presets';
import { BRAND, CATALOG, CATEGORIES, entryOf, hasImage, hasFont, hasLogo, hasText, IMAGE_PRESETS, isLight, mountOf, TEMPLATES, type Item, type Wall } from './data';
import { BRAND_ASSETS, resolveSrc } from './brand';
import { presetDataUrl } from './graphics';
import { imageAspect, readImage, readLogo } from './images';
import { checks, wallOf } from './place';
import { hasPkg, PACKAGES } from './packages';
import { useSalon } from './store';
import { MOODS, moodOf, type MoodId } from './mood';

const cm = (m: number) => Math.round(m * 100);

export function CmInput({ label, value, onCommit, min = 1, max = 2000, testid }: { label: string; value: number; onCommit: (m: number) => void; min?: number; max?: number; testid?: string }) {
  const [draft, setDraft] = useState<string | null>(null);
  const [err, setErr] = useState(false);
  const commit = () => {
    if (draft === null) return;
    const n = Number(draft);
    if (Number.isFinite(n) && n >= min && n <= max) {
      setErr(false);
      if (Math.round(n) !== cm(value)) onCommit(Math.round(n) / 100);
    } else setErr(true);
    setDraft(null);
  };
  return (
    <label className="flex min-w-0 flex-1 flex-col text-[11px] text-[var(--muted)]">
      {label}
      <input
        type="number"
        inputMode="numeric"
        value={draft ?? String(cm(value))}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        className={`mt-0.5 h-10 w-full rounded-lg border bg-[var(--input)] px-2 text-right text-sm tabular-nums text-[var(--text)] outline-none focus:border-[var(--accent)] ${err ? 'border-[var(--danger)]' : 'border-[var(--border)]'}`}
        data-testid={testid}
      />
    </label>
  );
}

export const Section = ({ title, children, right }: { title: string; children: ReactNode; right?: ReactNode }) => (
  <section className="space-y-2">
    <div className="flex items-center justify-between">
      <h3 className="flex items-center gap-1.5 text-[12px] font-bold text-[var(--muted)]">
        <span className="h-3 w-[3px] rounded-full bg-[var(--accent)]" />
        {title}
      </h3>
      {right}
    </div>
    {children}
  </section>
);

function Swatches({ value, colors, onPick, testid }: { value: string; colors: string[]; onPick: (c: string) => void; testid?: string }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5" data-testid={testid}>
      {colors.map((c) => (
        <button
          key={c}
          aria-label={c}
          onClick={() => onPick(c)}
          className={`h-7 w-7 rounded-full border ${value.toLowerCase() === c.toLowerCase() ? 'ring-2 ring-[var(--accent)] ring-offset-1 ring-offset-[var(--panel)]' : ''}`}
          style={{ background: c, borderColor: 'var(--border)' }}
        />
      ))}
      <label className="relative h-7 w-7 cursor-pointer overflow-hidden rounded-full border border-dashed border-[var(--muted)] text-center text-[13px] leading-7 text-[var(--muted)]" title="직접 고르기">
        +
        <input type="color" value={value} onChange={(e) => onPick(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" />
      </label>
    </div>
  );
}

const BODY_COLORS = ['#ffffff', '#f2f0ec', BRAND.beige, '#cfc6b8', '#8a8580', '#2a2b2d', '#1d1e20', BRAND.deep, BRAND.red];
const TEXT_COLORS = ['#ffffff', '#1d1e20', BRAND.red, '#ff2d55', '#ffd166', '#7cf2ff', BRAND.beige];
const LIGHT_COLORS = ['#fff1d6', '#ffe2b8', '#ffffff', '#e6f0ff', '#ff6a80', '#7cf2ff'];

// ── 물건 추가 ──
export function CatalogPanel() {
  const add = useSalon((s) => s.add);
  const items = useSalon((s) => s.project.items);
  const toggle = useSalon((s) => s.pressPkg);
  const setPanel = useSalon((s) => s.setPanel);
  const pick = (fn: () => void) => {
    fn();
    setPanel('item');
  };
  return (
    <div className="space-y-4" data-testid="catalog">
      <Section title="Rray 세팅 (누르면 한 번에)">
        <div className="space-y-1.5">
          {PACKAGES.map((p) => {
            const on = hasPkg(items, p.id);
            const spa = p.id === 'spa';
            return (
              <button
                key={p.id}
                onClick={() => toggle(p.id)}
                className="w-full rounded-2xl p-3 text-left shadow-sm transition"
                style={on ? { background: spa ? 'linear-gradient(120deg, #d9c6a8, #b89a72)' : 'var(--pkg-on)', color: 'var(--pkg-on-fg)' } : { background: spa ? 'linear-gradient(120deg, #f4ede2, #e6dccd)' : 'var(--accent-soft)', color: spa ? '#5b4632' : 'var(--text)' }}
                data-testid={`cat-pkg-${p.id}`}
              >
                <div className="flex items-center justify-between text-[15px] font-extrabold tracking-tight" style={spa ? { fontFamily: '"Snell Roundhand","Segoe Script","Brush Script MT",cursive' } : undefined}>
                  <span>{p.name}</span>
                  <span className="font-sans text-[12px] font-semibold opacity-90">{on ? '✓ 세팅됨 · 빼기' : '＋ 세팅'}</span>
                </div>
                <div className="mt-0.5 text-[12px] opacity-80">{p.desc}</div>
              </button>
            );
          })}
        </div>
      </Section>
      {CATEGORIES.map((cat) => (
        <Section key={cat} title={cat}>
          <div className="grid grid-cols-2 gap-1.5">
            {CATALOG.filter((c) => c.category === cat).map((c) => (
              <button key={c.kind} onClick={() => pick(() => add(c.kind))} className="rounded-xl border border-[var(--border)] bg-[var(--panel)] p-2 text-left hover:border-[var(--accent)]" data-testid={`add-${c.kind}`}>
                <div className="text-[13px] font-semibold">{c.name}</div>
                <div className="text-[11px] leading-tight text-[var(--muted)]">{c.desc}</div>
                <div className="mt-0.5 text-[10px] tabular-nums text-[var(--muted)]">
                  {c.cm[0]}×{c.cm[1]}×{c.cm[2]}cm
                </div>
              </button>
            ))}
          </div>
        </Section>
      ))}
      <p className="text-[11px] leading-relaxed text-[var(--muted)]">
        3D 화면에서 물건을 끌어 옮겨요. 벽 물건(포스터·시트지·네온·전광판)은 가장 가까운 벽에, 간판은 매장 앞 간판 띠에 자동으로 붙어요.
      </p>
    </div>
  );
}

// ── 이미지 고르기 ──
const BRAND_POSTERS = BRAND_ASSETS.filter((a) => a.type === 'poster');
const BRAND_LOGOS = BRAND_ASSETS.filter((a) => a.type === 'logo');
const BRAND_VIDEOS = BRAND_ASSETS.filter((a) => a.type === 'video');
const VIDEO_KINDS: Item['kind'][] = ['cube', 'ledPanel', 'ledStand'];

const IMAGE_TITLE: Partial<Record<Item['kind'], string>> = { sign: '간판 전체를 이미지로', projSign: '간판 면을 이미지로', counter: '앞면 그래픽', zone: '바닥 그래픽' };
const FITTABLE: Item['kind'][] = ['poster', 'xbanner', 'sheet', 'ledPanel', 'zone', 'sign'];
const OPTIONAL_IMAGE: Item['kind'][] = ['sign', 'projSign', 'counter', 'zone'];

/** 이 시안에 올린 사진들(다른 물건에도 다시 쓰기) */
function useMyImages() {
  const items = useSalon((s) => s.project.items);
  return useMemo(() => [...new Set(items.map((i) => i.image).filter((v): v is string => !!v && !v.startsWith('preset:') && !v.startsWith('brand:')))], [items]);
}

function ImagePicker({ it }: { it: Item }) {
  const update = useSalon((s) => s.update);
  const mine = useMyImages();
  const file = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const fitToImage = async (src: string) => {
    const a = await imageAspect(src);
    const cur = useSalon.getState().project.items.find((i) => i.id === it.id);
    if (!cur) return;
    // 가로 길이를 두고 높이(바닥 표시는 깊이)를 비율에 맞춤
    if (cur.kind === 'zone') return update(it.id, { size: { ...cur.size, d: Math.max(0.3, Math.round((cur.size.w / a) * 100) / 100) } });
    update(it.id, { size: { ...cur.size, h: Math.max(0.1, Math.round((cur.size.w / a) * 100) / 100) } });
  };
  const onFile = async (f: File | undefined) => {
    if (!f) return;
    setBusy(true);
    setErr(null);
    try {
      const { src } = await readImage(f);
      update(it.id, { image: src });
      // 포스터·배너는 사진 비율대로 높이를 맞춘다(찌그러지지 않게)
      if (it.kind === 'poster' || it.kind === 'xbanner') await fitToImage(src);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
      if (file.current) file.current.value = '';
    }
  };
  return (
    <Section
      title={IMAGE_TITLE[it.kind] ?? '이미지'}
      right={
        <div className="flex gap-3">
          {FITTABLE.includes(it.kind) && it.image && (
            <button className="text-[11px] font-semibold text-[var(--accent)]" onClick={() => fitToImage(it.image!)}>
              사진 비율로 크기 맞추기
            </button>
          )}
          {OPTIONAL_IMAGE.includes(it.kind) && it.image && (
            <button className="text-[11px] font-semibold text-[var(--muted)]" onClick={() => update(it.id, { image: undefined })} data-testid="clear-image">
              이미지 빼기
            </button>
          )}
        </div>
      }
    >
      <div className="grid grid-cols-5 gap-1.5">
        {IMAGE_PRESETS.map((p) => (
          <button key={p.id} onClick={() => update(it.id, { image: `preset:${p.id}` })} className={`overflow-hidden rounded-lg border ${it.image === `preset:${p.id}` ? 'border-[var(--accent)] ring-1 ring-[var(--accent)]' : 'border-[var(--border)]'}`} title={p.name}>
            <img src={presetDataUrl(p.id)} alt={p.name} className="aspect-square w-full object-cover" />
          </button>
        ))}
        <button onClick={() => file.current?.click()} className={`flex aspect-square flex-col items-center justify-center rounded-lg border border-dashed text-[10px] leading-tight text-[var(--muted)] ${it.image && !it.image.startsWith('preset:') ? 'border-[var(--accent)]' : 'border-[var(--muted)]'}`} data-testid="upload-image">
          {it.image && !it.image.startsWith('preset:') && !it.image.startsWith('brand:') ? <img src={it.image} alt="" className="h-full w-full object-cover" /> : busy ? '읽는 중…' : <>📷<br />내 사진</>}
        </button>
      </div>
      {VIDEO_KINDS.includes(it.kind) && BRAND_VIDEOS.length > 0 && (
        <div className="space-y-1">
          <p className="text-[11px] text-[var(--muted)]">Rray 영상 (화면에서 반복 재생)</p>
          <div className="grid grid-cols-2 gap-1.5" data-testid="brand-videos">
            {BRAND_VIDEOS.map((a) => (
              <button
                key={a.id}
                title={a.name}
                onClick={() => update(it.id, { image: `brand:${a.id}` })}
                className={`overflow-hidden rounded-lg border text-left ${it.image === `brand:${a.id}` ? 'border-[var(--accent)] ring-1 ring-[var(--accent)]' : 'border-[var(--border)]'}`}
              >
                <video src={a.url} muted autoPlay loop playsInline className="aspect-video w-full bg-black object-cover" />
                <div className="truncate px-1.5 py-1 text-[10px]">{a.name}</div>
              </button>
            ))}
          </div>
        </div>
      )}
      {BRAND_POSTERS.length > 0 && (
        <div className="space-y-1">
          <p className="text-[11px] text-[var(--muted)]">Rray 브랜드 자료</p>
          <div className="grid grid-cols-5 gap-1.5" data-testid="brand-images">
            {BRAND_POSTERS.map((a) => (
              <button
                key={a.id}
                title={a.name}
                onClick={async () => {
                  update(it.id, { image: `brand:${a.id}` });
                  if (it.kind === 'poster' || it.kind === 'xbanner') await fitToImage(`brand:${a.id}`);
                }}
                className={`overflow-hidden rounded-lg border ${it.image === `brand:${a.id}` ? 'border-[var(--accent)] ring-1 ring-[var(--accent)]' : 'border-[var(--border)]'}`}
              >
                <img src={a.url} alt={a.name} className="aspect-square w-full object-cover" />
              </button>
            ))}
          </div>
        </div>
      )}
      {mine.length > 0 && (
        <div className="space-y-1">
          <p className="text-[11px] text-[var(--muted)]">내 이미지 (이 시안에 올린 사진)</p>
          <div className="grid grid-cols-5 gap-1.5" data-testid="my-images">
            {mine.map((src, k) => (
              <button
                key={k}
                onClick={async () => {
                  update(it.id, { image: src });
                  if (it.kind === 'poster' || it.kind === 'xbanner') await fitToImage(src);
                }}
                className={`overflow-hidden rounded-lg border ${it.image === src ? 'border-[var(--accent)] ring-1 ring-[var(--accent)]' : 'border-[var(--border)]'}`}
              >
                <img src={src} alt="" className="aspect-square w-full object-cover" />
              </button>
            ))}
          </div>
        </div>
      )}
      <input ref={file} type="file" accept="image/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} data-testid="image-file" />
      {err && <p className="text-[12px] text-[var(--danger)]">{err}</p>}
      <p className="text-[11px] text-[var(--muted)]">시안 이미지·제품 사진·영상 캡처를 올리면 그대로 붙어요.</p>
    </Section>
  );
}

/** 다른 간판·카운터에 올린 로고 다시 쓰기 */
function MyLogos({ it }: { it: Item }) {
  const items = useSalon((s) => s.project.items);
  const update = useSalon((s) => s.update);
  const logos = useMemo(() => [...new Set(items.map((i) => i.logo).filter((v): v is string => !!v && v !== it.logo && !v.startsWith('brand:')))], [items, it.logo]);
  if (!logos.length) return null;
  return (
    <div className="flex items-center gap-1" data-testid="my-logos">
      <span className="text-[11px] text-[var(--muted)]">같은 로고:</span>
      {logos.slice(0, 3).map((src, k) => (
        <button key={k} onClick={() => update(it.id, { logo: src, image: undefined })} className="h-7 rounded-md border border-[var(--border)] bg-white px-1">
          <img src={resolveSrc(src)} alt="로고" className="h-5 object-contain" />
        </button>
      ))}
    </div>
  );
}

// ── 간판 로고 ──
function LogoPicker({ it }: { it: Item }) {
  const update = useSalon((s) => s.update);
  const file = useRef<HTMLInputElement>(null);
  const [err, setErr] = useState<string | null>(null);
  const onFile = async (f: File | undefined) => {
    if (!f) return;
    setErr(null);
    try {
      update(it.id, { logo: await readLogo(f), image: undefined });
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      if (file.current) file.current.value = '';
    }
  };
  return (
    <Section title="로고" right={<MyLogos it={it} />}>
      {BRAND_LOGOS.length > 0 && (
        <div className="flex flex-wrap gap-1.5" data-testid="brand-logos">
          {BRAND_LOGOS.map((a) => (
            <button
              key={a.id}
              onClick={() => update(it.id, { logo: `brand:${a.id}`, image: undefined })}
              className={`flex h-10 items-center gap-1.5 rounded-lg border bg-white px-2 text-[11px] text-[#24272b] ${it.logo === `brand:${a.id}` ? 'border-[var(--accent)] ring-1 ring-[var(--accent)]' : 'border-[var(--border)]'}`}
            >
              <img src={a.url} alt="" className="h-6 object-contain" />
              {a.name}
            </button>
          ))}
        </div>
      )}
      <div className="flex items-center gap-2">
        <button
          onClick={() => file.current?.click()}
          className="flex h-14 flex-1 items-center justify-center overflow-hidden rounded-lg border border-dashed border-[var(--muted)] px-2 text-[12px] text-[var(--muted)]"
          style={it.logo ? { background: it.color } : undefined}
          data-testid="upload-logo"
        >
          {it.logo ? <img src={resolveSrc(it.logo)} alt="로고" className="max-h-11 object-contain" /> : '＋ 로고 파일 올리기 (PNG 추천)'}
        </button>
        {it.logo && (
          <button className="btn" onClick={() => update(it.id, { logo: undefined })}>
            빼기
          </button>
        )}
      </div>
      <input ref={file} type="file" accept="image/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} data-testid="logo-file" />
      {err && <p className="text-[12px] text-[var(--danger)]">{err}</p>}
      <p className="text-[11px] text-[var(--muted)]">{it.kind === 'counter' ? '카운터 앞면에 로고가 붙어요.' : it.kind === 'projSign' ? '로고 아래에 글자가 들어가요(글자를 지우면 로고만).' : '로고 + 매장명 간판이 돼요.'} 단색 배경 로고는 배경을 자동으로 지우고, 어두운 간판에선 로고의 검정 부분이 글자색으로 바뀌어요.</p>
    </Section>
  );
}

// ── 선택한 물건 ──
export function Inspector() {
  const it = useSalon((s) => s.project.items.find((i) => i.id === s.selectedId));
  const items = useSalon((s) => s.project.items);
  const shop = useSalon((s) => s.project.shop);
  const update = useSalon((s) => s.update);
  const rotate = useSalon((s) => s.rotate);
  const dup = useSalon((s) => s.duplicate);
  const remove = useSalon((s) => s.remove);
  const moveToWall = useSalon((s) => s.moveToWall);
  if (!it) return <p className="text-sm text-[var(--muted)]">3D 화면에서 물건을 눌러 선택하세요.</p>;
  const m = mountOf(it.kind);
  const e = entryOf(it.kind);
  const issues = checks(items, shop).get(it.id) ?? [];
  const sz = (k: 'w' | 'd' | 'h') => (v: number) => update(it.id, { size: { ...it.size, [k]: v } });
  return (
    <div className="space-y-4" data-testid="inspector">
      <div>
        <input value={it.name} onChange={(ev) => update(it.id, { name: ev.target.value })} className="w-full bg-transparent text-base font-bold outline-none" data-testid="item-name" />
        <p className="text-[11px] text-[var(--muted)]">
          {e.name} · {({ floor: '바닥', wall: '벽 부착', ceiling: '천장', facade: '외관' } as const)[m]}
        </p>
      </div>
      {issues.length > 0 && (
        <div className="rounded-lg bg-amber-500/10 px-3 py-2 text-[12px] text-amber-700 dark:text-amber-300">
          {issues.map((i, k) => (
            <p key={k}>⚠ {i.message}</p>
          ))}
        </div>
      )}
      <Section title="크기 (cm)">
        <div className="flex gap-2">
          <CmInput label="가로" value={it.size.w} onCommit={sz('w')} testid="size-w" />
          {it.kind !== 'sheet' && <CmInput label={m === 'wall' || m === 'facade' ? '두께' : '깊이'} value={it.size.d} onCommit={sz('d')} testid="size-d" />}
          <CmInput label="높이" value={it.size.h} onCommit={sz('h')} min={1} testid="size-h" />
        </div>
        {m === 'wall' && (
          <div className="space-y-1">
            <p className="text-[11px] text-[var(--muted)]">붙일 벽 (화면에서 끌면 이 벽을 따라 좌우·위아래로 움직여요)</p>
            <div className="grid grid-cols-4 gap-1" data-testid="wall-buttons">
              {(['front', 'back', 'right', 'left'] as Wall[]).map((w) => (
                <button key={w} onClick={() => moveToWall(it.id, w)} className={`rounded-lg border py-1.5 text-[12px] ${wallOf(it.rot) === w ? 'border-[var(--accent)] bg-[var(--accent-soft)] font-semibold text-[var(--accent)]' : 'border-[var(--border)]'}`}>
                  {WALL_LABEL[w]}
                </button>
              ))}
            </div>
          </div>
        )}
        {(m === 'wall' || m === 'facade') && (
          <div className="flex gap-2">
            <CmInput label="바닥에서 높이" value={it.y ?? 1.2} min={0} max={600} onCommit={(v) => update(it.id, { y: v })} testid="mount-y" />
            <div className="flex-1" />
          </div>
        )}
        {(m === 'floor' || m === 'ceiling') && (
          <div className="flex gap-2">
            <button className="btn flex-1" onClick={() => rotate(it.id, 90)} data-testid="rotate">
              ↻ 90° 회전
            </button>
            <button className="btn flex-1" onClick={() => rotate(it.id, 45)}>
              ↻ 45°
            </button>
          </div>
        )}
      </Section>
      {hasImage(it.kind) && <ImagePicker it={it} />}
      {it.kind === 'sheet' && (
        <Section title="비침 정도 (반투명 시트지)">
          <label className="flex items-center gap-3 text-sm">
            <input
              type="range"
              min={0}
              max={90}
              step={5}
              value={Math.round((it.see ?? 0) * 100)}
              onChange={(ev) => update(it.id, { see: Number(ev.target.value) / 100 })}
              className="flex-1 accent-[var(--accent)]"
              data-testid="sheet-see"
            />
            <span className="w-12 text-right tabular-nums">{Math.round((it.see ?? 0) * 100)}%</span>
          </label>
          <p className="text-xs text-[var(--muted)]">0% = 안 비침 · 30% = 안이 살짝 보임 · 60% 이상 = 많이 비침</p>
        </Section>
      )}
      {hasLogo(it.kind) && <LogoPicker it={it} />}
      {hasText(it.kind) && (
        <Section title="글자">
          <input value={it.text ?? ''} onChange={(ev) => update(it.id, { text: ev.target.value })} placeholder="문구" className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--input)] px-3 text-sm outline-none focus:border-[var(--accent)]" data-testid="item-text" />
          {it.kind === 'sign' && <input value={it.small ?? ''} onChange={(ev) => update(it.id, { small: ev.target.value })} placeholder="매장명 옆 작은 글자 (예: 알레이)" className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--input)] px-3 text-sm outline-none focus:border-[var(--accent)]" />}
          {it.kind === 'sign' && <input value={it.sub ?? ''} onChange={(ev) => update(it.id, { sub: ev.target.value })} placeholder="작은 문구 (선택)" className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--input)] px-3 text-sm outline-none focus:border-[var(--accent)]" />}
          {(it.kind === 'logoWall' || it.kind === 'partition') && <input value={it.sub ?? ''} onChange={(ev) => update(it.id, { sub: ev.target.value })} placeholder="작은 문구 (선택)" className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--input)] px-3 text-sm outline-none focus:border-[var(--accent)]" />}
          {hasFont(it.kind) && (
            <div className="grid grid-cols-2 gap-1.5" data-testid="font-buttons">
              {(['sans', 'script'] as const).map((f) => (
                <button key={f} className={`rounded-lg border py-1.5 text-[13px] ${(it.font ?? 'sans') === f ? 'border-[var(--accent)] bg-[var(--accent-soft)] font-semibold text-[var(--accent)]' : 'border-[var(--border)]'}`} onClick={() => update(it.id, { font: f })} style={f === 'script' ? { fontFamily: '"Snell Roundhand","Segoe Script","Brush Script MT",cursive' } : undefined}>
                  {f === 'sans' ? '고딕' : 'Script'}
                </button>
              ))}
            </div>
          )}
          <Swatches value={it.textColor ?? '#ffffff'} colors={TEXT_COLORS} onPick={(c) => update(it.id, { textColor: c })} />
          {(it.kind === 'sign' || it.kind === 'projSign' || it.kind === 'zone') && it.image && (
            <button className="text-[12px] font-semibold text-[var(--accent)]" onClick={() => update(it.id, { image: undefined })}>
              이미지 빼고 글자로
            </button>
          )}
        </Section>
      )}
      {it.kind !== 'neon' && (
        <Section title={it.kind === 'sign' || it.kind === 'projSign' || it.kind === 'zone' ? '바탕 색' : '본체 색'}>
          <Swatches value={it.color} colors={BODY_COLORS} onPick={(c) => update(it.id, { color: c })} />
          {it.color2 !== undefined && (
            <>
              <p className="text-[11px] text-[var(--muted)]">{it.kind === 'counter' ? '포인트 띠' : '의자·보조 색'}</p>
              <Swatches value={it.color2} colors={BODY_COLORS} onPick={(c) => update(it.id, { color2: c })} />
            </>
          )}
        </Section>
      )}
      {isLight(it.kind) && (
        <Section
          title="불빛"
          right={
            <button
              role="switch"
              aria-checked={it.on !== false}
              onClick={() => update(it.id, { on: it.on === false })}
              className={`relative h-6 w-11 rounded-full transition ${it.on !== false ? 'bg-[var(--accent)]' : 'bg-[var(--subtle)]'}`}
              data-testid="light-toggle"
            >
              <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition ${it.on !== false ? 'left-[22px]' : 'left-0.5'}`} />
            </button>
          }
        >
          {it.lightColor !== undefined && <Swatches value={it.lightColor} colors={LIGHT_COLORS} onPick={(c) => update(it.id, { lightColor: c })} />}
        </Section>
      )}
      <div className="flex gap-2 pt-1">
        <button className="btn flex-1" onClick={() => dup(it.id)} data-testid="duplicate">
          복제
        </button>
        <button className="btn flex-1 !text-[var(--danger)]" onClick={() => remove(it.id)} data-testid="delete">
          삭제
        </button>
      </div>
    </div>
  );
}

// ── 매장 설정 ──
// 입구에서 들어오며 볼 때 기준 (x=0 벽이 오른쪽)
const WALL_LABEL: Record<Wall, string> = { front: '앞(유리)', back: '안쪽 벽', left: '오른쪽 벽', right: '왼쪽 벽' };
const FASCIA_COLORS = ['#2a2b2d', '#1d1e20', '#f3f1ed', BRAND.beige, BRAND.deep, BRAND.red, '#56483d'];

export function ShopPanel() {
  const shop = useSalon((s) => s.project.shop);
  const tpl = useSalon((s) => s.project.template);
  const night = useSalon((s) => s.project.night);
  const setShop = useSalon((s) => s.setShop);
  const setNight = useSalon((s) => s.setNight);
  const apply = useSalon((s) => s.applyTemplate);
  // 아티팩트 화면에서는 브라우저 확인창(confirm)이 막혀 있어서, 화면 안에서 한 번 더 누르게 한다
  const [pending, setPending] = useState<string | null>(null);
  return (
    <div className="space-y-5" data-testid="shop-panel">
      <Section title="매장 템플릿">
        <div className="space-y-1.5">
          {TEMPLATES.map((t) => (
            <button
              key={t.id}
              onClick={() => {
                if (t.id === tpl) return;
                if (pending !== t.id) return setPending(t.id);
                setPending(null);
                apply(t.id);
              }}
              onBlur={() => setPending((p) => (p === t.id ? null : p))}
              className={`w-full rounded-xl border p-2.5 text-left ${t.id === tpl || pending === t.id ? 'border-[var(--accent)] bg-[var(--accent-soft)]' : 'border-[var(--border)]'}`}
              data-testid={`tpl-${t.id}`}
            >
              <div className="text-[13px] font-bold">{t.name}</div>
              <div className={`text-[11px] ${pending === t.id ? 'font-semibold text-[var(--accent)]' : 'text-[var(--muted)]'}`}>
                {pending === t.id ? '한 번 더 누르면 바뀌어요 (지금 배치는 사라지고, ↶ 되돌리기로 복구 가능)' : t.desc}
              </div>
            </button>
          ))}
        </div>
      </Section>
      <Section title="매장 크기 (cm, 실내)">
        <div className="flex gap-2">
          <CmInput label="폭(정면)" value={shop.w} min={250} max={2000} onCommit={(w) => setShop({ w, doorX: Math.min(shop.doorX, w - shop.doorW / 2) })} testid="shop-w" />
          <CmInput label="깊이" value={shop.d} min={300} max={3000} onCommit={(d) => setShop({ d })} testid="shop-d" />
          <CmInput label="천장 높이" value={shop.h} min={220} max={500} onCommit={(h) => setShop({ h })} testid="shop-h" />
        </div>
        <div className="flex gap-2">
          <CmInput label="출입문 위치(왼쪽부터)" value={shop.doorX} min={50} max={cm(shop.w) - 40} onCommit={(doorX) => setShop({ doorX })} />
          <CmInput label="문 폭" value={shop.doorW} min={70} max={250} onCommit={(doorW) => setShop({ doorW })} />
        </div>
      </Section>
      <Section title="브랜드 톤 (화면·Rray 세팅 포인트 색)">
        <MoodPicker />
      </Section>
      <Section title="바닥">
        <div className="grid grid-cols-5 gap-1.5">
          {(Object.keys(FLOOR_FINISHES) as FloorFinishId[]).map((id) => (
            <button key={id} onClick={() => setShop({ floor: id })} className={`flex flex-col items-center gap-0.5 rounded-lg border p-1 text-[10px] ${shop.floor === id ? 'border-[var(--accent)]' : 'border-transparent'}`}>
              <span className="h-7 w-full rounded" style={{ background: FLOOR_FINISHES[id].swatch }} />
              {FLOOR_FINISHES[id].name}
            </button>
          ))}
        </div>
      </Section>
      <Section title="벽 색">
        <Swatches value={shop.walls} colors={WALL_PALETTE.map((p) => p.hex)} onPick={(walls) => setShop({ walls })} />
        <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[12px]">
          <span className="text-[var(--muted)]">포인트 벽</span>
          {(['none', 'back', 'right', 'left'] as const).map((w) => (
            <button
              key={w}
              onClick={() => setShop({ accent: w === 'none' ? undefined : { wall: w, color: shop.accent?.color ?? BRAND.beige } })}
              className={`rounded-full border px-2.5 py-1 ${(shop.accent?.wall ?? 'none') === w ? 'border-[var(--accent)] text-[var(--accent)]' : 'border-[var(--border)]'}`}
            >
              {w === 'none' ? '없음' : WALL_LABEL[w]}
            </button>
          ))}
        </div>
        {shop.accent && <Swatches value={shop.accent.color} colors={[BRAND.beige, '#e9e3da', BRAND.deep, BRAND.red, '#2a2b2d', ...WALL_PALETTE.slice(4, 8).map((p) => p.hex)]} onPick={(color) => setShop({ accent: { ...shop.accent!, color } })} />}
      </Section>
      <Section title="외관 간판 띠 색">
        <Swatches value={shop.fascia} colors={FASCIA_COLORS} onPick={(fascia) => setShop({ fascia })} />
      </Section>
      <Section title="시간">
        <div className="flex gap-2">
          <button className={`btn flex-1 ${!night ? 'btn-accent' : ''}`} onClick={() => setNight(false)}>
            ☀ 낮
          </button>
          <button className={`btn flex-1 ${night ? 'btn-accent' : ''}`} onClick={() => setNight(true)} data-testid="night-on">
            🌙 밤 (간판·LED 점등)
          </button>
        </div>
      </Section>
    </div>
  );
}

/** 브랜드 톤 고르기 (가구·벽은 그대로, 포인트 색만) */
export function MoodPicker({ compact = false }: { compact?: boolean }) {
  const mood = moodOf(useSalon((s) => s.project.mood));
  const setMood = useSalon((s) => s.setMood);
  return (
    <div className={`grid grid-cols-2 gap-1.5 ${compact ? '' : 'pb-1'}`} data-testid="mood-picker">
      {(Object.keys(MOODS) as MoodId[]).map((id) => (
        <button
          key={id}
          onClick={() => setMood(id)}
          className={`flex items-center gap-2 rounded-xl border p-2 text-left text-[12px] font-semibold ${mood.id === id ? 'border-[var(--accent)] bg-[var(--accent-soft)]' : 'border-[var(--border)]'}`}
          data-testid={`mood-${id}`}
        >
          <span className="flex overflow-hidden rounded-md border border-black/10">
            {MOODS[id].swatch.map((c) => (
              <span key={c} className="h-6 w-3" style={{ background: c }} />
            ))}
          </span>
          {MOODS[id].name}
        </button>
      ))}
    </div>
  );
}
