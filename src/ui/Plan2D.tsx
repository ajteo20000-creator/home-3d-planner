// 2D 평면 보기: 층별 탑뷰, 실제 도면처럼 벽·문 호·치수선(cm)을 그린다. SVG 좌표 단위 = cm
import { useEffect, useMemo, useRef } from 'react';
import { deriveFloorplan, type DerivedFloorplan, type Rect } from '../lib/floorplanGeometry';
import { mToCm } from '../lib/units';
import { beginDrag, dragTo, endDrag, useAppStore } from '../store/useAppStore';
import type { Floorplan } from '../data/floorplan';
import type { LevelId } from '../data/design';
import { catalogById, type CatalogItem } from '../data/catalog';
import { distancesFor } from '../lib/distances';
import { levelCtx } from '../lib/levels';
import { footprintOf } from '../lib/placement';
import { aabb } from '../lib/geometry';
import { sceneApi } from '../scene/sceneApi';
import { useChecks } from '../store/useChecks';

const c = (m: number) => m * 100;
const M = 70; // 여백(cm)

/** 치수선: 축(x 또는 z) 방향으로 a~b, 반대 축 위치 at */
function Dim({ axis, a, b, at, side = -1, label }: { axis: 'x' | 'z'; a: number; b: number; at: number; side?: 1 | -1; label?: string }) {
  const len = mToCm(b - a);
  if (len <= 0) return null;
  const A = c(a), B = c(b), P = c(at);
  const txt = label ?? String(len);
  const tick = 5;
  if (axis === 'x') {
    return (
      <g className="dim" data-dim={txt}>
        <line x1={A} y1={P} x2={B} y2={P} />
        <line x1={A} y1={P - tick} x2={A} y2={P + tick} />
        <line x1={B} y1={P - tick} x2={B} y2={P + tick} />
        <text x={(A + B) / 2} y={P + (side < 0 ? -5 : 13)} textAnchor="middle">{txt}</text>
      </g>
    );
  }
  return (
    <g className="dim" data-dim={txt}>
      <line x1={P} y1={A} x2={P} y2={B} />
      <line x1={P - tick} y1={A} x2={P + tick} y2={A} />
      <line x1={P - tick} y1={B} x2={P + tick} y2={B} />
      <text x={P + (side < 0 ? -5 : 5)} y={(A + B) / 2} textAnchor="middle" transform={`rotate(-90 ${P + (side < 0 ? -5 : 5)} ${(A + B) / 2})`} dy={side < 0 ? 0 : 8}>{txt}</text>
    </g>
  );
}

function R({ r, className, label, sub }: { r: Rect; className: string; label?: string; sub?: string }) {
  const cx = c((r.x0 + r.x1) / 2), cz = c((r.z0 + r.z1) / 2);
  return (
    <g>
      <rect x={c(r.x0)} y={c(r.z0)} width={c(r.x1 - r.x0)} height={c(r.z1 - r.z0)} className={className} />
      {label && (
        <text x={cx} y={cz + (sub ? -3 : 4)} textAnchor="middle" className="room-label">{label}</text>
      )}
      {sub && (
        <text x={cx} y={cz + 11} textAnchor="middle" className="room-sub">{sub}</text>
      )}
    </g>
  );
}

const size = (r: Rect) => `${mToCm(r.x1 - r.x0)}×${mToCm(r.z1 - r.z0)}`;

function ExteriorWalls({ d, fp, loft }: { d: DerivedFloorplan; fp: Floorplan; loft: boolean }) {
  const t = c(fp.wallThickness.exterior);
  const W = c(d.W), D = c(loft ? d.loftZ1 : d.D);
  const ed = fp.openings.entranceDoor;
  const win = fp.openings.mainWindow;
  const doorA = c(ed.center - ed.width / 2), doorB = c(ed.center + ed.width / 2);
  const winA = c(win.center - win.width / 2), winB = c(win.center + win.width / 2);
  return (
    <g className="wall">
      {/* 위(현관 벽) */}
      {loft ? <rect x={-t} y={-t} width={W + 2 * t} height={t} /> : (
        <>
          <rect x={-t} y={-t} width={doorA + t} height={t} />
          <rect x={doorB} y={-t} width={W + t - doorB} height={t} />
        </>
      )}
      <rect x={-t} y={0} width={t} height={D} />
      <rect x={W} y={0} width={t} height={D} />
      {!loft && (
        <>
          <rect x={-t} y={D} width={winA + t} height={t} />
          <rect x={winB} y={D} width={W + t - winB} height={t} />
          {/* 창: 얇은 이중선 */}
          <rect x={winA} y={D} width={winB - winA} height={t} className="window" />
          <line x1={winA} y1={D + t / 2} x2={winB} y2={D + t / 2} className="window-line" />
        </>
      )}
      {!loft && (
        <g className="door">
          {/* 현관문: 바깥으로 열림 */}
          <line x1={doorB} y1={-t} x2={doorB} y2={-t - (doorB - doorA)} />
          <path d={`M ${doorA} ${-t} A ${doorB - doorA} ${doorB - doorA} 0 0 1 ${doorB} ${-t - (doorB - doorA)}`} className="swing" />
        </g>
      )}
    </g>
  );
}

function GroundPlan({ d, fp }: { d: DerivedFloorplan; fp: Floorplan }) {
  const ti = c(fp.wallThickness.interior);
  const bd = fp.openings.bathDoor;
  const bx = c(d.bathroom.x1), bz = c(d.bathroom.z1);
  const dA = c(bd.from), dB = c(bd.from + bd.width), dw = c(bd.width);
  const t = fp.wallThickness.exterior;
  const rc = fp.rightColumn;
  return (
    <g>
      <R r={{ x0: 0, x1: d.W, z0: 0, z1: d.D }} className="floor" />
      <R r={d.bathroom} className="tile" />
      <R r={d.entranceTile} className="entrance" />
      {/* 복층 윤곽(위층) */}
      <rect x={0} y={0} width={c(d.W)} height={c(d.loftZ1)} className="loft-outline" />
      <text x={c(d.W) / 2 - 20} y={c(d.loftZ1) - 5} className="hint" textAnchor="middle">↑ 위: 복층 (z {mToCm(d.loftZ1)}까지)</text>

      {/* 화장실 내벽 + 문(안쪽으로 열림) */}
      <g className="wall">
        <rect x={bx - ti} y={0} width={ti} height={dA} />
        <rect x={bx - ti} y={dB} width={ti} height={bz - dB} />
        <rect x={0} y={bz - ti} width={bx} height={ti} />
      </g>
      <g className="door">
        <line x1={bx - ti} y1={dB} x2={bx - ti - dw} y2={dB} />
        <path d={`M ${bx - ti} ${dA} A ${dw} ${dw} 0 0 0 ${bx - ti - dw} ${dB}`} className="swing" />
      </g>
      {/* 화장실 위생기구 기호 */}
      <g className="fixture-sym">
        <rect x={0} y={0} width={Math.min(90, (bx - ti) * 0.6)} height={Math.min(90, (bz - ti) * 0.4)} className="shower" />
        <text x={Math.min(90, (bx - ti) * 0.6) / 2} y={Math.min(90, (bz - ti) * 0.4) / 2 + 3} textAnchor="middle" className="room-sub">샤워</text>
        <ellipse cx={43} cy={Math.min(Math.min(90, (bz - ti) * 0.4) + 55, bz - ti - 35)} rx={20} ry={17} />
        <rect x={0} y={Math.min(Math.min(90, (bz - ti) * 0.4) + 55, bz - ti - 35) - 20} width={18} height={40} />
      </g>
      <R r={d.bathroom} className="none" label="화장실" sub={size({ ...d.bathroom })} />

      {/* 오른쪽 열 */}
      <R r={d.fridge} className="fixture" label="냉장고" />
      <R r={d.kitchen} className="fixture" label="주방" sub={`깊이 ${mToCm(d.kitchen.x1 - d.kitchen.x0)}`} />
      <g className="fixture-sym">
        <rect x={c(d.kitchen.x0) + 8} y={c(d.kitchen.z0 + (d.kitchen.z1 - d.kitchen.z0) * 0.2) - 25} width={c(d.W - d.kitchen.x0) - 20} height={50} rx={4} />
        <circle cx={c((d.kitchen.x0 + d.W) / 2)} cy={c(d.kitchen.z0 + (d.kitchen.z1 - d.kitchen.z0) * 0.82) - 14} r={9} />
        <circle cx={c((d.kitchen.x0 + d.W) / 2)} cy={c(d.kitchen.z0 + (d.kitchen.z1 - d.kitchen.z0) * 0.82) + 14} r={9} />
      </g>
      <R r={d.stairs} className="fixture stairs" />
      {d.steps.map((s, i) => (
        <line key={i} x1={c(s.x0)} x2={c(s.x1)} y1={c(rc.stairAscend === 'toFront' ? s.z0 : s.z1)} y2={c(rc.stairAscend === 'toFront' ? s.z0 : s.z1)} className="step" />
      ))}
      <g className="arrow">
        <line x1={c((d.stairs.x0 + d.stairs.x1) / 2)} x2={c((d.stairs.x0 + d.stairs.x1) / 2)} y1={c(rc.stairAscend === 'toFront' ? d.stairs.z1 : d.stairs.z0) + (rc.stairAscend === 'toFront' ? -24 : 24)} y2={c(rc.stairAscend === 'toFront' ? d.stairs.z0 : d.stairs.z1) + (rc.stairAscend === 'toFront' ? 12 : -12)} markerEnd="url(#arrow)" />
      </g>
      <text x={c((d.stairs.x0 + d.stairs.x1) / 2)} y={c(rc.stairAscend === 'toFront' ? d.stairs.z1 : d.stairs.z0) + (rc.stairAscend === 'toFront' ? -8 : 14)} className="room-sub stair-label" textAnchor="middle">계단 {d.steps.length}단 · 오름</text>
      <R r={d.storage} className="fixture" label="수납" />
      <R r={d.boiler} className="fixture" label="보일러" />

      <R r={{ ...d.corridor, z1: d.bathroom.z1 }} className="none" label="현관·복도" />
      <R r={d.mainSpace} className="none" label="메인 공간" sub={size(d.mainSpace)} />

      {/* 치수선 */}
      <g>
        <Dim axis="x" a={0} b={d.bathroom.x1} at={-t - 1.05} />
        <Dim axis="x" a={d.bathroom.x1} b={d.kitchenX0} at={-t - 1.05} />
        <Dim axis="x" a={d.kitchenX0} b={d.W} at={-t - 1.05} />
        <Dim axis="x" a={0} b={d.W} at={-t - 1.33} />
        <Dim axis="x" a={0} b={d.stairX0} at={d.D + t + 0.2} side={1} />
        <Dim axis="x" a={d.stairX0} b={d.W} at={d.D + t + 0.2} side={1} />
        <Dim axis="z" a={0} b={d.bathroom.z1} at={-t - 0.22} />
        <Dim axis="z" a={d.bathroom.z1} b={d.D} at={-t - 0.22} />
        <Dim axis="z" a={0} b={d.D} at={-t - 0.5} />
        <Dim axis="z" a={0} b={rc.fridgeEnd} at={d.W + t + 0.2} side={1} />
        <Dim axis="z" a={rc.fridgeEnd} b={rc.kitchenEnd} at={d.W + t + 0.2} side={1} />
        <Dim axis="z" a={rc.kitchenEnd} b={rc.stairsEnd} at={d.W + t + 0.2} side={1} />
        <Dim axis="z" a={rc.stairsEnd} b={rc.storageEnd} at={d.W + t + 0.2} side={1} />
        <Dim axis="z" a={rc.storageEnd} b={d.D} at={d.W + t + 0.2} side={1} />
      </g>
      <text x={c(fp.openings.entranceDoor.center - fp.openings.entranceDoor.width / 2) - 6} y={-c(t) - 10} textAnchor="end" className="hint">현관문</text>
      <text x={c(fp.openings.mainWindow.center)} y={c(d.D + t) + 46} textAnchor="middle" className="hint">창 {mToCm(fp.openings.mainWindow.width)}</text>
    </g>
  );
}

function LoftPlan({ d, fp }: { d: DerivedFloorplan; fp: Floorplan }) {
  const t = fp.wallThickness.exterior;
  return (
    <g>
      {/* 아래층 오픈 공간(흐리게) */}
      <rect x={0} y={c(d.loftZ1)} width={c(d.W)} height={c(d.D - d.loftZ1)} className="void" />
      <text x={c(d.W) / 2} y={c((d.loftZ1 + d.D) / 2)} textAnchor="middle" className="hint">아래층 오픈 공간 (천장고 {mToCm(fp.heights.openCeiling)})</text>
      <R r={d.loftArea} className="floor" />
      <R r={d.loftFrontStorage} className="fixture" label="앞쪽 수납" />
      <R r={d.loftLeftStorage} className="fixture" label="수납" />
      <R r={d.loftUsable} className="none" label="복층 사용 공간" sub={`${size(d.loftUsable)} · 천장고 ${mToCm(fp.heights.loftHeadroom)}`} />
      {d.stairOpening && <R r={d.stairOpening} className="opening" label="계단" />}
      {/* 난간 */}
      <line x1={c(d.leftStorageWidth)} y1={c(d.loftZ1)} x2={c(d.stairOpening && d.stairOpening.z1 >= d.loftZ1 - 1e-6 ? d.stairOpening.x0 : d.W)} y2={c(d.loftZ1)} className="railing" />
      {d.stairOpening && <line x1={c(d.stairOpening.x0)} y1={c(d.stairOpening.z0)} x2={c(d.stairOpening.x0)} y2={c(d.stairOpening.z1)} className="railing" />}
      <ExteriorWalls d={d} fp={fp} loft />
      <Dim axis="x" a={0} b={d.leftStorageWidth} at={-t - 0.22} />
      <Dim axis="x" a={d.leftStorageWidth} b={d.W} at={-t - 0.22} />
      <Dim axis="x" a={0} b={d.W} at={-t - 0.5} />
      <Dim axis="z" a={0} b={fp.loft.frontStorageDepth} at={-t - 0.22} />
      <Dim axis="z" a={fp.loft.frontStorageDepth} b={d.loftZ1} at={-t - 0.22} />
      <Dim axis="z" a={0} b={d.loftZ1} at={-t - 0.5} />
    </g>
  );
}

/** 가구(현재 층) + 선택 치수·거리 + 정렬 가이드 */
const layer = (cat: CatalogItem) => (cat.tags.includes('rug') ? 0 : cat.mount === 'floor' ? 1 : cat.mount === 'ceiling' ? 3 : 2);

function Furniture2D({ level, d, fp }: { level: LevelId; d: DerivedFloorplan; fp: Floorplan }) {
  const items = useAppStore((s) => s.design.items);
  const selectedId = useAppStore((s) => s.selectedId);
  const guides = useAppStore((s) => s.guides);
  const issues = useChecks();
  const bad = new Set(issues.map((i) => i.itemId));
  const sel = items.find((i) => i.id === selectedId && i.level === level);
  const ctx = levelCtx(fp, d, level);
  const lines = sel ? distancesFor(footprintOf(sel), ctx, items.filter((o) => o.id !== sel.id && o.level === level).map(footprintOf)) : [];
  return (
    <g>
      {items
        .filter((it) => it.level === level)
        .map((it) => ({ it, cat: catalogById(it.catalogId) }))
        // 그리는 순서: 러그 → 바닥 가구 → 올려놓기·벽 → 천장
        .sort((a, b) => layer(a.cat) - layer(b.cat))
        .map(({ it, cat }) => {
          const stacked = cat.mount !== 'floor';
          const rug = cat.tags.includes('rug');
          const w = c(it.size.w), dd = c(it.size.d);
          // 라벨: 긴 쪽 방향으로, 칸에 들어가는 크기로. 다른 가구 위에 올린 물건(y>0)은 라벨 생략
          const t = (it.rotationDeg * Math.PI) / 180;
          const aw = Math.abs(w * Math.cos(t)) + Math.abs(dd * Math.sin(t));
          const ah = Math.abs(w * Math.sin(t)) + Math.abs(dd * Math.cos(t));
          const vertical = ah > aw * 1.3;
          const along = vertical ? ah : aw, across = vertical ? aw : ah;
          const fs = Math.min(9.5, (along * 0.85) / Math.max(2, it.name.length), across * 0.55);
          const showLabel = !stacked && !rug && fs >= 5;
          return (
            <g key={it.id} className={`item ${bad.has(it.id) ? 'bad' : ''} ${it.id === selectedId ? 'selected' : ''} ${stacked ? 'stacked' : ''} ${rug ? 'rug' : ''}`} data-item={it.id} style={{ cursor: it.locked ? 'default' : 'move' }}>
              <g transform={`translate(${c(it.x)} ${c(it.z)}) rotate(${-it.rotationDeg})`}>
                <rect className="body" x={-w / 2} y={-dd / 2} width={w} height={dd} rx={2} />
                <line className="front" x1={-w / 2 + 3} x2={w / 2 - 3} y1={dd / 2 - 1.5} y2={dd / 2 - 1.5} />
              </g>
              {showLabel && (
                <text x={c(it.x)} y={c(it.z) + fs / 3} textAnchor="middle" style={{ fontSize: fs }} transform={vertical ? `rotate(-90 ${c(it.x)} ${c(it.z)})` : undefined}>
                  {it.locked ? '🔒' : ''}
                  {it.name}
                </text>
              )}
            </g>
          );
        })}
      {sel && (
        <g className="dim">
          {lines.map((l) => (
            <g key={l.dir}>
              <line x1={c(l.from[0])} y1={c(l.from[1])} x2={c(l.to[0])} y2={c(l.to[1])} strokeDasharray="3 2" />
              <text x={c((l.from[0] + l.to[0]) / 2) + (l.dir.endsWith('z') ? 4 : 0)} y={c((l.from[1] + l.to[1]) / 2) + (l.dir.endsWith('x') ? -3 : 3)} textAnchor={l.dir.endsWith('z') ? 'start' : 'middle'}>
                {mToCm(l.dist)}
              </text>
            </g>
          ))}
          <text x={c(sel.x)} y={c(aabb(footprintOf(sel)).z1) + 11} textAnchor="middle" data-testid="size-label-2d">
            {mToCm(sel.size.w)}×{mToCm(sel.size.d)}×{mToCm(sel.size.h)}
          </text>
        </g>
      )}
      {guides.map((g, i) => (
        <line key={i} className="guide" {...(g.axis === 'x' ? { x1: c(g.at), x2: c(g.at), y1: c(g.from) - 30, y2: c(g.to) + 30 } : { y1: c(g.at), y2: c(g.at), x1: c(g.from) - 30, x2: c(g.to) + 30 })} />
      ))}
    </g>
  );
}

export function Plan2D() {
  const fp = useAppStore((s) => s.floorplan);
  const levelView = useAppStore((s) => s.levelView);
  const overlay = useAppStore((s) => s.overlay);
  const d = useMemo(() => deriveFloorplan(fp), [fp]);
  const level = levelView === 'loft' ? 'loft' : 'ground';
  const W = c(d.W), D = c(d.D);
  const top = level === 'ground' ? 185 : M + 30; // 1층은 현관문 열림 호 + 치수선 공간
  const vb = `${-M - 20} ${-top} ${W + 2 * M + 40} ${D + top + M + 30}`;
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<null | { id: string; pid: number; ox: number; oz: number; sx: number; sy: number; moved: boolean }>(null);
  const select = useAppStore((s) => s.select);

  /** 화면 좌표 → 도면 좌표(m) */
  const toFloor = (cx: number, cy: number) => {
    const svg = svgRef.current;
    const m = svg?.getScreenCTM();
    if (!svg || !m) return null;
    const p = new DOMPoint(cx, cy).matrixTransform(m.inverse());
    return { x: p.x / 100, z: p.y / 100 };
  };
  useEffect(() => {
    sceneApi.planToFloor = toFloor;
    return () => {
      sceneApi.planToFloor = null;
    };
  });

  const onDown = (e: React.PointerEvent<SVGSVGElement>) => {
    const el = (e.target as Element).closest('[data-item]');
    if (!el) {
      select(null);
      return;
    }
    const id = el.getAttribute('data-item')!;
    select(id);
    const it = useAppStore.getState().design.items.find((i) => i.id === id);
    const p = toFloor(e.clientX, e.clientY);
    if (!it || !p || !beginDrag(id)) return;
    drag.current = { id, pid: e.pointerId, ox: it.x - p.x, oz: it.z - p.z, sx: e.clientX, sy: e.clientY, moved: false };
    svgRef.current?.setPointerCapture(e.pointerId);
  };
  const onMove = (e: React.PointerEvent) => {
    const dr = drag.current;
    if (!dr || dr.pid !== e.pointerId) return;
    if (!dr.moved && Math.hypot(e.clientX - dr.sx, e.clientY - dr.sy) < 4) return;
    dr.moved = true;
    const p = toFloor(e.clientX, e.clientY);
    if (p) dragTo(dr.id, p.x + dr.ox, p.z + dr.oz);
  };
  const onUp = (e: React.PointerEvent) => {
    const dr = drag.current;
    if (!dr || dr.pid !== e.pointerId) return;
    drag.current = null;
    endDrag(dr.id);
  };

  return (
    <div className="plan2d absolute inset-0 overflow-auto" data-testid="plan2d">
      <div className="pointer-events-none absolute bottom-3 left-3 rounded-full bg-[var(--panel)] px-3 py-1 text-xs font-semibold text-[var(--muted)] shadow-sm">
        {level === 'loft' ? '복층 평면' : '1층 평면'} · 단위 cm
      </div>
      <svg ref={svgRef} viewBox={vb} className="h-full w-full touch-none select-none" preserveAspectRatio="xMidYMid meet" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
        <defs>
          <marker id="arrow" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
            <path d="M 0 0 L 10 5 L 0 10 z" className="arrow-head" />
          </marker>
          <pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="8" className="hatch-line" />
          </pattern>
        </defs>
        {overlay.show && (
          <image
            href={`${import.meta.env.BASE_URL}floorplan.jpg`}
            x={0}
            y={0}
            width={W}
            opacity={overlay.opacity}
            preserveAspectRatio="xMinYMin meet"
            transform={`translate(${overlay.dx} ${overlay.dz}) rotate(${overlay.rotation} ${W / 2} ${D / 2}) scale(${overlay.scale})`}
          />
        )}
        <g opacity={overlay.show ? 0.85 : 1}>
          {level === 'ground' ? <GroundPlan d={d} fp={fp} /> : <LoftPlan d={d} fp={fp} />}
          {level === 'ground' && <ExteriorWalls d={d} fp={fp} loft={false} />}
          <Furniture2D level={level} d={d} fp={fp} />
        </g>
      </svg>
    </div>
  );
}
