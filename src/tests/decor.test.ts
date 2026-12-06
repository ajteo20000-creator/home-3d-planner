// Phase 3: 꾸미기 — 붙이는 방식(올려놓기·벽·천장), 러그 겹침 예외, 스타일 프리셋, 시간대, 사진 배경 지우기
import { describe, expect, it } from 'vitest';
import { emptyDesign, normalizeDesign, type PlacedItem } from '../data/design';
import { defaultFloorplan } from '../data/floorplan';
import { daylight, kelvinToHex, STYLE_PRESETS } from '../data/presets';
import { runChecks } from '../lib/checks';
import { deriveFloorplan } from '../lib/floorplanGeometry';
import { levelCtx } from '../lib/levels';
import { baseY, pointInFootprint, snapToWall, supportTop } from '../lib/mounts';
import { opaqueBounds, removeBackground } from '../lib/photo';
import { recolor } from '../store/useAppStore';

const fp = defaultFloorplan;
const d = deriveFloorplan(fp);
const ground = levelCtx(fp, d, 'ground');
const loft = levelCtx(fp, d, 'loft');

const item = (catalogId: string, p: Partial<PlacedItem> = {}): PlacedItem => ({
  id: p.id ?? catalogId,
  catalogId,
  name: p.name ?? catalogId,
  level: p.level ?? 'ground',
  x: p.x ?? 1.3,
  z: p.z ?? 4.5,
  y: p.y,
  rotationDeg: p.rotationDeg ?? 0,
  size: p.size ?? { w: 0.8, d: 0.6, h: 0.72 },
  colors: p.colors ?? {},
  owned: false,
});

describe('점이 회전 사각형 안에 있는가', () => {
  it('회전 0°/90°', () => {
    const f = { x: 1, z: 1, w: 2, d: 0.5, rot: 0 };
    expect(pointInFootprint(1.9, 1.2, f)).toBe(true);
    expect(pointInFootprint(1, 1.4, f)).toBe(false);
    expect(pointInFootprint(1, 1.9, { ...f, rot: 90 })).toBe(true);
    expect(pointInFootprint(1.9, 1, { ...f, rot: 90 })).toBe(false);
  });
});

describe('올려놓기', () => {
  const table = item('table-2p', { id: 't', size: { w: 0.8, d: 0.6, h: 0.72 } });
  const lamp = item('table-lamp', { id: 'l', x: 1.4, z: 4.6, size: { w: 0.25, d: 0.25, h: 0.45 } });
  it('테이블 위에 놓으면 테이블 윗면 높이', () => {
    expect(supportTop(lamp, [table, lamp])).toBeCloseTo(0.72);
    expect(baseY(lamp, [table, lamp], ground)).toBeCloseTo(0.72);
  });
  it('테이블 밖이면 바닥', () => {
    expect(baseY({ ...lamp, x: 2.4 }, [table, lamp], ground)).toBe(0);
  });
  it('러그는 받침이 아님', () => {
    const rug = item('rug-rect', { id: 'r', size: { w: 1.6, d: 2.3, h: 0.01 } });
    expect(supportTop(lamp, [rug, lamp])).toBe(0);
  });
  it('테이블 위 램프는 겹침 경고가 없다', () => {
    expect(runChecks([table, lamp], fp).filter((i) => i.kind === 'overlap')).toHaveLength(0);
  });
});

describe('러그·커튼은 겹쳐도 괜찮다', () => {
  it('러그 위 소파', () => {
    const rug = item('rug-rect', { id: 'r', size: { w: 1.6, d: 2.3, h: 0.01 } });
    const sofa = item('sofa-2', { id: 's', size: { w: 1.5, d: 0.85, h: 0.8 } });
    expect(runChecks([rug, sofa], fp).filter((i) => i.kind === 'overlap')).toHaveLength(0);
  });
});

describe('벽 부착', () => {
  const size = { w: 1.23, d: 0.05 };
  it('가장 가까운 벽에 등을 붙이고 방 안쪽을 본다', () => {
    const left = snapToWall(0.3, 4, size, 'ground', ground);
    expect(left).toMatchObject({ wall: 'left', rot: 90 });
    expect(left.x).toBeCloseTo(0.025);
    const back = snapToWall(1.3, d.D - 0.2, size, 'ground', ground);
    expect(back).toMatchObject({ wall: 'back', rot: 180 });
    expect(back.z).toBeCloseTo(d.D - 0.025);
    expect(snapToWall(3.4, 4, size, 'ground', ground)).toMatchObject({ wall: 'right', rot: 270 });
  });
  it('벽 끝을 넘지 않는다', () => {
    const s = snapToWall(-5, 0.1, size, 'ground', ground);
    expect(s.x - size.w / 2).toBeGreaterThanOrEqual(-1e-9);
  });
  it('복층 안쪽 가장자리(난간)에는 붙지 않는다', () => {
    const s = snapToWall(1.5, d.loftArea.z1 - 0.05, size, 'loft', loft);
    expect(s.wall).not.toBe('back');
  });
  it('벽 높이는 입력값 그대로', () => {
    const tv = item('tv-wall-55', { y: 1.1, size: { w: 1.23, d: 0.05, h: 0.71 } });
    expect(baseY(tv, [tv], ground)).toBe(1.1);
  });
  it('냉장고 위 벽 선반은 고정물 겹침 경고 없음, 냉장고 높이에 걸리면 경고', () => {
    const z = (d.fridge.z0 + d.fridge.z1) / 2;
    const shelf = item('wall-shelf', { x: d.W - 0.1, z, y: 2.0, size: { w: 0.5, d: 0.2, h: 0.04 }, rotationDeg: 270 });
    expect(runChecks([shelf], fp).filter((i) => i.kind === 'fixture')).toHaveLength(0);
    expect(runChecks([{ ...shelf, y: 1.0 }], fp).filter((i) => i.kind === 'fixture').length).toBeGreaterThan(0);
  });
});

describe('천장형', () => {
  it('펜던트는 천장에 매달린다 (오픈 공간 3.60 / 복층 아래 2.30)', () => {
    const p = item('pendant', { size: { w: 0.35, d: 0.35, h: 0.6 } });
    expect(baseY({ ...p, z: d.D - 0.5 }, [], ground)).toBeCloseTo(3.0);
    expect(baseY({ ...p, x: 2.5, z: 2.0 }, [], ground)).toBeCloseTo(fp.heights.underLoftCeiling - 0.6);
  });
});

describe('스타일 프리셋', () => {
  it('5종, 60-30-10 색 3개씩', () => {
    expect(STYLE_PRESETS).toHaveLength(5);
    for (const p of STYLE_PRESETS) expect(p.ratio).toHaveLength(3);
  });
  it('가구 색 바꾸기: 패브릭 → 프리셋 패브릭, 흰 수납 → 화이트, 검정 TV는 그대로', () => {
    const pal = STYLE_PRESETS[2].palette;
    const sofa = item('sofa-2', { colors: { fabric: '#cfc6b8', body: '#c8a27a' } });
    expect(recolor(sofa, pal)).toEqual({ fabric: pal.fabric, body: pal.wood });
    expect(recolor(item('wardrobe', { colors: { body: '#f2f0ec' } }), pal).body).toBe(pal.white);
    expect(recolor(item('tv-55', { colors: { body: '#2c2d2f' } }), pal).body).toBe('#2c2d2f');
    expect(recolor(item('rug-rect', { colors: { fabric: '#d8cbb5' } }), pal).fabric).toBe(pal.rug);
  });
});

describe('조명·시간대', () => {
  it('색온도: 낮을수록 주황, 6500K는 거의 흰색', () => {
    const warm = kelvinToHex(2700), cool = kelvinToHex(6500);
    expect(parseInt(warm.slice(5, 7), 16)).toBeLessThan(parseInt(cool.slice(5, 7), 16));
    for (const i of [1, 3, 5]) expect(parseInt(cool.slice(i, i + 2), 16)).toBeGreaterThan(0xf0);
  });
  it('한낮이 가장 밝고 밤엔 햇빛이 없다', () => {
    expect(daylight(13).sunIntensity).toBeGreaterThan(daylight(8).sunIntensity);
    expect(daylight(21).sunIntensity).toBe(0);
  });
});

describe('디자인 기본값 채우기', () => {
  it('꾸미기 항목이 없는 예전 디자인', () => {
    const old = { ...emptyDesign(), finishes: undefined, lighting: undefined } as unknown as Parameters<typeof normalizeDesign>[0];
    const n = normalizeDesign(old);
    expect(n.finishes.walls).toBeTruthy();
    expect(n.lighting.colorTempK).toBe(3000);
  });
});

describe('사진 배경 지우기', () => {
  // 10×10 흰 배경 가운데 4×4 갈색 물건 + 물건 안쪽 흰 점 1개
  const make = () => {
    const w = 10, h = 10, a = new Uint8ClampedArray(w * h * 4).fill(255);
    for (let y = 3; y < 7; y++) for (let x = 3; x < 7; x++) a.set([120, 80, 50, 255], (y * w + x) * 4);
    a.set([255, 255, 255, 255], (4 * w + 4) * 4);
    return a;
  };
  it('테두리와 이어진 흰 배경만 지우고 물건 안쪽 흰색은 남긴다', () => {
    const a = make();
    const r = removeBackground(a, 10, 10);
    expect(r).toBeCloseTo(84 / 100);
    expect(a[(0 * 10 + 0) * 4 + 3]).toBe(0);
    expect(a[(4 * 10 + 4) * 4 + 3]).toBe(255);
    expect(opaqueBounds(a, 10, 10)).toEqual({ x0: 3, y0: 3, x1: 6, y1: 6 });
  });
  it('모서리 색이 제각각이면(방 사진 등) 지우지 않는다', () => {
    const a = make();
    a.set([0, 0, 0, 255], 0);
    a.set([255, 0, 0, 255], 9 * 4);
    expect(removeBackground(a, 10, 10)).toBe(0);
  });
});
