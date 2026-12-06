// 검증: 겹침 / 벽·고정물 관통 / 천장 초과 (SPEC 5-3 중 Phase 2 범위)
import { catalogById, isSoft } from '../data/catalog';
import type { PlacedItem } from '../data/design';
import type { Floorplan } from '../data/floorplan';
import { deriveFloorplan } from './floorplanGeometry';
import { corners, obbOverlap, rectOverlap } from './geometry';
import { levelCtx, type LevelCtx } from './levels';
import { footprintOf } from './placement';
import { baseY } from './mounts';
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

/** 가구 밑면의 절대 높이 */
export const itemBase = (it: PlacedItem, ctx: LevelCtx, items: PlacedItem[] = []) => ctx.floorY + baseY(it, items, ctx);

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
    const base = itemBase(it, ctx, items);
    const top = base + it.size.h;
    const soft = isSoft(catalogById(it.catalogId));

    // 겹침: 같은 층, 위에서 본 OBB 겹침 + 높이 범위 겹침 (러그·커튼은 겹쳐도 괜찮음)
    for (let j = i + 1; j < items.length; j++) {
      const o = items[j];
      if (soft || o.level !== it.level || isSoft(catalogById(o.catalogId))) continue;
      const ob = itemBase(o, ctx, items);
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
      // 높이 정보가 있으면 위아래로 비켜 있는 경우는 괜찮음 (예: 냉장고 위 벽 선반)
      if (s.y0 !== undefined && s.y1 !== undefined && (top <= s.y0 + 0.002 || base >= s.y1 - 0.002)) continue;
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
