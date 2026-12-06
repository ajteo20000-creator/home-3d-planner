// 검증: 겹침 / 벽·고정물 관통 / 천장 초과 (SPEC 5-3 중 Phase 2 범위)
import type { PlacedItem } from '../data/design';
import type { Floorplan } from '../data/floorplan';
import { deriveFloorplan } from './floorplanGeometry';
import { corners, obbOverlap, rectOverlap } from './geometry';
import { levelCtx, type LevelCtx } from './levels';
import { footprintOf } from './placement';
import { mToCm } from './units';

export type IssueKind = 'overlap' | 'fixture' | 'wall' | 'ceiling';

export interface Issue {
  id: string;
  itemId: string;
  otherId?: string;
  kind: IssueKind;
  severity: 'red' | 'yellow';
  message: string;
}

export const itemBase = (it: PlacedItem, ctx: LevelCtx) => ctx.floorY + (it.y ?? 0);

/** 놓인 위치에서 가장 낮은 천장 (네 모서리 + 중심) */
export function minCeiling(it: PlacedItem, ctx: LevelCtx): number {
  const f = footprintOf(it);
  const pts = [...corners(f), [f.x, f.z] as [number, number]];
  return Math.min(...pts.map(([x, z]) => ctx.ceilingAt(x, z)));
}

export function runChecks(items: PlacedItem[], fp: Floorplan): Issue[] {
  const d = deriveFloorplan(fp);
  const ctxs = { ground: levelCtx(fp, d, 'ground'), loft: levelCtx(fp, d, 'loft') };
  const issues: Issue[] = [];

  items.forEach((it, i) => {
    const ctx = ctxs[it.level];
    const f = footprintOf(it);
    const base = itemBase(it, ctx);
    const top = base + it.size.h;

    // 겹침: 같은 층, 위에서 본 OBB 겹침 + 높이 범위 겹침
    for (let j = i + 1; j < items.length; j++) {
      const o = items[j];
      if (o.level !== it.level) continue;
      const ob = itemBase(o, ctx);
      if (top <= ob + 0.002 || ob + o.size.h <= base + 0.002) continue;
      if (obbOverlap(f, footprintOf(o))) {
        issues.push({ id: `ov-${it.id}-${o.id}`, itemId: it.id, otherId: o.id, kind: 'overlap', severity: 'red', message: `${it.name}와(과) ${o.name}이(가) 겹쳐요` });
        issues.push({ id: `ov-${o.id}-${it.id}`, itemId: o.id, otherId: it.id, kind: 'overlap', severity: 'red', message: `${o.name}와(과) ${it.name}이(가) 겹쳐요` });
      }
    }

    // 벽 관통: 바닥 범위 밖으로 나감
    const b = ctx.bounds;
    const out = corners(f).some(([x, z]) => x < b.x0 - 0.005 || x > b.x1 + 0.005 || z < b.z0 - 0.005 || z > b.z1 + 0.005);
    if (out) issues.push({ id: `wall-${it.id}`, itemId: it.id, kind: 'wall', severity: 'red', message: `${it.name}이(가) 벽을 뚫고 나가요` });

    // 고정물 관통 (화장실은 안에 들어가는 건 괜찮고, 벽만 검사)
    const hit = new Set<string>();
    for (const s of ctx.solids) {
      if (s.id === 'bathroom') continue;
      if (rectOverlap(f, s.rect) && !hit.has(s.name)) {
        hit.add(s.name);
        issues.push({ id: `fx-${it.id}-${s.id}`, itemId: it.id, kind: 'fixture', severity: 'red', message: `${it.name}이(가) ${s.name}과(와) 겹쳐요` });
      }
    }

    // 천장 초과
    const ceil = minCeiling(it, ctx);
    const over = top - ceil;
    if (over > 0.004) {
      issues.push({ id: `ceil-${it.id}`, itemId: it.id, kind: 'ceiling', severity: 'red', message: `${it.name}이(가) 천장보다 ${mToCm(over)}cm 높아요` });
    }
  });
  return issues;
}
