// 꾸미기 패널: 스타일 프리셋 · 바닥 · 벽 · 천장 · 조명/시간대 · 품질 (SPEC 5-4, 5-5)
import { useState } from 'react';
import { catalogById } from '../data/catalog';
import { CEILING_LIGHTS, isLightOn, type LevelId } from '../data/design';
import { COLOR_TEMPS, FLOOR_FINISHES, hourLabel, kelvinToHex, STYLE_PRESETS, WALL_NAME, WALL_PALETTE, type ColorTemp, type FloorFinishId, type WallId } from '../data/presets';
import { useAppStore, type Quality } from '../store/useAppStore';
import { Segmented, Toggle } from './Controls';

const Section = ({ title, children, hint }: { title: string; children: React.ReactNode; hint?: string }) => (
  <section className="space-y-2.5">
    <div className="flex items-baseline justify-between gap-2">
      <h3 className="text-[13px] font-bold">{title}</h3>
      {hint && <span className="text-[11px] text-[var(--muted)]">{hint}</span>}
    </div>
    {children}
  </section>
);

/** 60-30-10 비율 막대 */
export function RatioBar({ colors, labels = false }: { colors: [string, string, string]; labels?: boolean }) {
  const parts: [number, string, string][] = [
    [60, colors[0], '베이스 60'],
    [30, colors[1], '서브 30'],
    [10, colors[2], '포인트 10'],
  ];
  return (
    <div>
      <div className="flex h-3 overflow-hidden rounded-full ring-1 ring-black/5">
        {parts.map(([p, c]) => (
          <span key={p} style={{ width: `${p}%`, background: c }} />
        ))}
      </div>
      {labels && (
        <div className="mt-1 flex text-[10px] text-[var(--muted)]">
          {parts.map(([p, , l]) => (
            <span key={p} style={{ width: `${p}%` }}>
              {l}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function Swatch({ color, active, onClick, label, size = 32 }: { color: string; active?: boolean; onClick: () => void; label: string; size?: number }) {
  return (
    <button
      onClick={onClick}
      title={label}
      aria-label={label}
      aria-pressed={active}
      className={`shrink-0 rounded-full ring-offset-2 ring-offset-[var(--panel)] transition-shadow ${active ? 'ring-2 ring-[var(--accent)]' : 'ring-1 ring-black/10'}`}
      style={{ width: size, height: size, background: color }}
    />
  );
}

/** 팔레트 + 직접 입력(HEX) */
export function ColorPicker({ value, onChange, palette, label }: { value: string; onChange: (hex: string) => void; palette: { name: string; hex: string }[]; label: string }) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = (v: string) => {
    const hex = v.startsWith('#') ? v : `#${v}`;
    if (/^#[0-9a-fA-F]{6}$/.test(hex)) onChange(hex.toLowerCase());
    setDraft(null);
  };
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {palette.map((p) => (
          <Swatch key={p.hex} color={p.hex} label={p.name} active={value.toLowerCase() === p.hex} onClick={() => onChange(p.hex)} />
        ))}
      </div>
      <div className="flex items-center gap-2">
        <input type="color" value={value} onChange={(e) => onChange(e.target.value)} aria-label={`${label} 색 고르기`} className="h-11 w-11 shrink-0 cursor-pointer rounded-lg border border-[var(--border)] bg-transparent p-1" />
        <input
          value={draft ?? value}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={(e) => commit(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
          aria-label={`${label} HEX`}
          className="h-11 w-28 rounded-lg border border-[var(--border)] bg-[var(--input)] px-2 font-mono text-sm uppercase outline-none focus:border-[var(--accent)]"
        />
      </div>
    </div>
  );
}

const FLOOR_LEVELS: { id: LevelId | 'entrance'; label: string }[] = [
  { id: 'ground', label: '1층' },
  { id: 'loft', label: '복층' },
  { id: 'entrance', label: '현관' },
];

export function StylePanel() {
  const finishes = useAppStore((s) => s.design.finishes);
  const lighting = useAppStore((s) => s.design.lighting);
  const items = useAppStore((s) => s.design.items);
  const quality = useAppStore((s) => s.quality);
  const { setFinishes, setLighting, toggleLight, applyPreset, nightMode, setQuality } = useAppStore.getState();
  const [floorLevel, setFloorLevel] = useState<LevelId | 'entrance'>('ground');
  const lamps = items.filter((it) => catalogById(it.catalogId).isLight);
  const accent = finishes.accentWall;

  return (
    <div className="space-y-6 pb-8" data-testid="style-panel">
      <Section title="스타일 프리셋" hint="배치는 그대로, 색·조명만 바뀌어요">
        <div className="grid grid-cols-1 gap-2">
          {STYLE_PRESETS.map((p) => (
            <button
              key={p.id}
              onClick={() => applyPreset(p.id)}
              data-preset={p.id}
              aria-pressed={finishes.preset === p.id}
              className={`rounded-xl border p-3 text-left transition-colors ${finishes.preset === p.id ? 'border-[var(--accent)] bg-[var(--accent-soft)]' : 'border-[var(--border)] hover:border-[var(--accent)]'}`}
            >
              <div className="mb-1.5 flex items-baseline justify-between gap-2">
                <span className="text-[14px] font-bold">{p.name}</span>
                <span className="text-[11px] tabular-nums text-[var(--muted)]">{p.colorTempK}K</span>
              </div>
              <p className="mb-2 text-[12px] text-[var(--muted)]">{p.desc}</p>
              <RatioBar colors={p.ratio} />
            </button>
          ))}
        </div>
        <p className="text-[11px] leading-relaxed text-[var(--muted)]">60-30-10 법칙: 벽·바닥 같은 베이스 60%, 큰 가구 30%, 쿠션·소품 포인트 10%로 맞추면 정돈돼 보여요.</p>
      </Section>

      <Section title="바닥">
        <Segmented label="바닥 위치" value={floorLevel} onChange={setFloorLevel} options={FLOOR_LEVELS.map((f) => ({ value: f.id, label: f.label }))} />
        <div className="grid grid-cols-3 gap-2">
          {(Object.keys(FLOOR_FINISHES) as FloorFinishId[]).map((id) => {
            const f = FLOOR_FINISHES[id];
            const active = finishes.floor[floorLevel] === id;
            return (
              <button
                key={id}
                onClick={() => setFinishes({ floor: { ...finishes.floor, [floorLevel]: id }, preset: undefined })}
                aria-pressed={active}
                data-floor={id}
                className={`flex flex-col items-center gap-1 rounded-xl border p-2 text-[11.5px] font-semibold ${active ? 'border-[var(--accent)] bg-[var(--accent-soft)]' : 'border-[var(--border)]'}`}
              >
                <span className="h-8 w-full rounded-md ring-1 ring-black/5" style={{ background: f.kind === 'tile' ? `${f.swatch} repeating-linear-gradient(0deg, transparent 0 14px, rgba(255,255,255,.55) 14px 15px), ${f.swatch}` : `repeating-linear-gradient(90deg, ${f.swatch} 0 18px, rgba(0,0,0,.08) 18px 19px)` }} />
                {f.name}
              </button>
            );
          })}
        </div>
      </Section>

      <Section title="벽 색">
        <ColorPicker label="벽" value={finishes.walls} palette={WALL_PALETTE} onChange={(walls) => setFinishes({ walls, preset: undefined })} />
      </Section>

      <Section title="포인트 벽" hint="한 면만 다른 색">
        <div className="flex flex-wrap gap-2">
          <Toggle on={!accent} onClick={() => setFinishes({ accentWall: undefined, preset: undefined })}>
            없음
          </Toggle>
          {(Object.keys(WALL_NAME) as WallId[]).map((id) => (
            <Toggle key={id} on={accent?.wallId === id} onClick={() => setFinishes({ accentWall: { wallId: id, color: accent?.color ?? '#b9c4b1' }, preset: undefined })}>
              {WALL_NAME[id]}
            </Toggle>
          ))}
        </div>
        {accent && <ColorPicker label="포인트 벽" value={accent.color} palette={WALL_PALETTE} onChange={(color) => setFinishes({ accentWall: { ...accent, color }, preset: undefined })} />}
      </Section>

      <Section title="천장 색" hint="복층 아래에서 보여요">
        <ColorPicker label="천장" value={finishes.ceiling} palette={WALL_PALETTE.slice(0, 5)} onChange={(ceiling) => setFinishes({ ceiling, preset: undefined })} />
      </Section>

      <Section title="시간대" hint={hourLabel(lighting.timeOfDay)}>
        <input
          type="range"
          min={6}
          max={22}
          step={0.5}
          value={lighting.timeOfDay}
          onChange={(e) => setLighting({ timeOfDay: Number(e.target.value) })}
          className="w-full accent-[var(--accent)]"
          aria-label="시간대"
          data-testid="time-slider"
        />
        <div className="flex justify-between text-[11px] text-[var(--muted)]">
          <span>아침</span>
          <span>낮</span>
          <span>저녁</span>
          <span>밤</span>
        </div>
      </Section>

      <Section title="조명">
        <div className="flex items-center gap-2">
          <span className="text-[12px] text-[var(--muted)]">색온도</span>
          <Segmented<string>
            label="색온도"
            value={String(lighting.colorTempK)}
            onChange={(v) => setLighting({ colorTempK: Number(v) as ColorTemp })}
            options={COLOR_TEMPS.map((k) => ({ value: String(k), label: `${k}K` }))}
          />
        </div>
        <div className="flex h-2 overflow-hidden rounded-full">
          {COLOR_TEMPS.map((k) => (
            <span key={k} className="flex-1" style={{ background: kelvinToHex(k), opacity: lighting.colorTempK === k ? 1 : 0.35 }} />
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {CEILING_LIGHTS.map((c) => (
            <Toggle key={c.id} on={isLightOn(lighting, c.id)} onClick={() => toggleLight(c.id)}>
              💡 {c.name}
            </Toggle>
          ))}
          {lamps.map((it) => (
            <Toggle key={it.id} on={isLightOn(lighting, it.id)} onClick={() => toggleLight(it.id)}>
              🪔 {it.name}
            </Toggle>
          ))}
        </div>
        {lamps.length === 0 && <p className="text-[11px] text-[var(--muted)]">가구 → 조명에서 스탠드·램프·간접등을 놓으면 여기서 켜고 끌 수 있어요.</p>}
        <button className="btn w-full" onClick={nightMode} data-testid="night-mode">
          🌙 밤 모드 (천장등 끄고 스탠드·간접등만)
        </button>
      </Section>

      <Section title="화면 품질" hint="폰이 뜨거우면 절전">
        <Segmented<Quality>
          label="화면 품질"
          value={quality}
          onChange={setQuality}
          options={[
            { value: 'auto', label: '자동' },
            { value: 'high', label: '고품질' },
            { value: 'low', label: '절전' },
          ]}
        />
      </Section>
    </div>
  );
}
