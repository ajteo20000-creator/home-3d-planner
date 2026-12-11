// 미용실 3D 시안: 템플릿·부착 규칙·검사
import { describe, expect, it } from 'vitest';
import { damageDoctorZone, makeItem, template, TEMPLATES } from '../salon/data';
import { baseY, checks, facadeY, glassTop, place, placeOnWall, T } from '../salon/place';

describe('매장 템플릿', () => {
  for (const t of TEMPLATES) {
    it(`${t.name}: 겹침·천장 초과 없음, 모두 매장 안`, () => {
      const { shop, items } = template(t.id);
      const placed = items.map((i) => place(i, i.x, i.z, shop, false));
      expect([...checks(placed, shop).values()].flat()).toEqual([]);
      for (const i of placed) {
        if (i.kind === 'sign' || i.kind === 'projSign') continue;
        expect(i.x).toBeGreaterThanOrEqual(0);
        expect(i.x).toBeLessThanOrEqual(shop.w);
        expect(i.z).toBeGreaterThanOrEqual(0);
        expect(i.z).toBeLessThanOrEqual(shop.d);
      }
    });
  }
  it('특화매장에는 데미지닥터 존·큐브 LED·레일·간판이 있다', () => {
    const kinds = template('promo').items.map((i) => i.kind);
    for (const k of ['zone', 'cube', 'rail', 'sign', 'neon', 'sheet'] as const) expect(kinds).toContain(k);
  });
});

describe('부착 규칙', () => {
  const { shop } = template('small');
  it('벽 물건은 가장 가까운 벽에 등을 붙이고 방 안을 본다', () => {
    const p = place(makeItem('poster'), shop.w - 0.3, 4, shop);
    expect(p.rot).toBe(270);
    expect(p.x).toBeCloseTo(shop.w - p.size.d / 2);
    const q = place(makeItem('poster'), 0.2, 4, shop);
    expect(q.rot).toBe(90);
    const g = place(makeItem('sheet'), 2, 0.1, shop);
    expect(g.rot).toBe(0); // 앞 유리
  });
  it('전면 간판은 앞벽 바깥, 거리 쪽을 보고 유리 위 간판 띠에 걸린다', () => {
    const s = place(makeItem('sign'), 2.8, 3, shop);
    expect(s.rot).toBe(180);
    expect(s.z).toBeLessThan(-T);
    expect(baseY(s, shop)).toBeCloseTo(glassTop(shop) + 0.08);
  });
  it('천장 물건은 천장에 매달린다', () => {
    const r = place(makeItem('rail'), 2, 3, shop);
    expect(baseY(r, shop) + r.size.h).toBeCloseTo(shop.h);
  });
  it('바닥 물건은 매장 밖으로 못 나간다', () => {
    const c = place(makeItem('counter'), -3, 50, shop);
    expect(c.x - c.size.w / 2).toBeGreaterThanOrEqual(-1e-9);
    expect(c.z + c.size.d / 2).toBeLessThanOrEqual(shop.d + 1e-9);
  });
  it('겹친 바닥 가구는 경고, 존 표시·시트지는 겹쳐도 괜찮다', () => {
    const a = place(makeItem('counter'), 2, 3, shop);
    const b = place(makeItem('sofa'), 2.2, 3, shop);
    const z = place(makeItem('zone'), 2, 3, shop);
    const res = checks([a, b, z], shop);
    expect(res.get(a.id)?.length).toBe(1);
    expect(res.has(z.id)).toBe(false);
  });
  it('데미지닥터 존 세트는 어느 매장 크기에도 안에 들어간다', () => {
    const solo = template('solo').shop;
    const zone = damageDoctorZone(solo).map((i) => place(i, i.x, i.z, solo, false));
    expect([...checks(zone, solo).values()].flat()).toEqual([]);
  });
});

describe('끌어 옮기기 규칙', () => {
  const { shop } = template('small');
  it('벽 물건은 붙은 벽을 벗어나지 않고 벽을 따라·위아래로만 움직인다', () => {
    const p = place(makeItem('poster'), shop.w, 3, shop); // 오른쪽 벽
    const moved = placeOnWall(p, 'right', 50, 9, shop); // 멀리·높이 끌어도
    expect(moved.rot).toBe(270);
    expect(moved.x).toBeCloseTo(shop.w - p.size.d / 2);
    expect(moved.z).toBeLessThanOrEqual(shop.d - p.size.w / 2 + 1e-9);
    expect((moved.y ?? 0) + p.size.h).toBeLessThanOrEqual(shop.h + 1e-9);
    expect(placeOnWall(p, 'right', 4, -3, shop).y).toBe(0);
  });
  it('다른 벽으로 옮기면 방향도 그 벽에 맞춘다', () => {
    const p = place(makeItem('poster'), shop.w, 3, shop);
    const b = placeOnWall(p, 'back', shop.w / 2, 1.2, shop);
    expect(b.rot).toBe(180);
    expect(b.z).toBeCloseTo(shop.d - p.size.d / 2);
  });
  it('간판은 위아래로 움직여도 간판 띠 근처에 머문다', () => {
    const s = makeItem('projSign');
    expect(facadeY(s, shop, -5)).toBeCloseTo(0.3);
    expect(facadeY(s, shop, 50)).toBeLessThan(shop.h + 1);
  });
});

describe('런칭쇼 템플릿 + Rray 패키지', () => {
  it('처음엔 평범한 9×12m 미용실(브랜딩 없음)', async () => {
    const { template, isPromo } = await import('../salon/data');
    const t = template('launch');
    expect(t.shop.w).toBe(9);
    expect(t.shop.d).toBe(12);
    expect(t.items.filter((i) => isPromo(i.kind))).toEqual([]);
    expect(t.items.find((i) => i.kind === 'counter')?.logo).toBeUndefined();
  });
  it('패키지 전체 세팅: 겹침·천장 초과 없음, 다시 빼면 원래대로', async () => {
    const { defaultProject } = await import('../salon/data');
    const { checks } = await import('../salon/place');
    const { PACKAGES, setPkg, hasPkg } = await import('../salon/packages');
    const p0 = defaultProject();
    let p = p0;
    for (const d of PACKAGES) p = setPkg(p, d.id, true);
    for (const d of PACKAGES) expect(hasPkg(p.items, d.id)).toBe(true);
    const kinds = new Set(p.items.map((i) => i.kind));
    for (const k of ['spaBed', 'partition', 'poster', 'cube', 'sign', 'neon'] as const) expect(kinds.has(k)).toBe(true);
    expect(p.items.find((i) => i.kind === 'counter' && !i.pkg)?.logo).toBeTruthy();
    expect([...checks(p.items, p.shop).keys()].map((id) => p.items.find((i) => i.id === id)?.name)).toEqual([]);
    for (const d of PACKAGES) p = setPkg(p, d.id, false);
    expect(p.items.length).toBe(p0.items.length);
    expect(p.shop.fascia).toBe(p0.shop.fascia);
    expect(p.items.find((i) => i.kind === 'counter')?.logo).toBeUndefined();
  });
  it('발표 모드: 단계마다 패키지가 하나씩 늘고 같은 물건(id)을 유지', async () => {
    const { defaultProject } = await import('../salon/data');
    const { presentView, tourSteps } = await import('../salon/packages');
    const p = defaultProject();
    const steps = tourSteps(p.shop);
    expect(steps.length).toBe(7);
    const counts: number[] = [];
    let prev: string[] = [];
    for (let i = 0; i < steps.length; i++) {
      const rev = new Set(steps.slice(0, i + 1).flatMap((s) => (s.pkg ? [s.pkg] : [])));
      const v = presentView(p, rev);
      const ids = v.items.map((it) => it.id);
      for (const id of prev) expect(ids).toContain(id);
      prev = ids;
      counts.push(ids.length);
    }
    expect(counts[0]).toBe(p.items.length);
    for (let i = 1; i < 6; i++) expect(counts[i]).toBeGreaterThan(counts[i - 1]);
  });
  it('걸어보기: 시선이 닿는 벽 찾기', async () => {
    const THREE = await import('three');
    const { wallHit } = await import('../salon/walk');
    const { template } = await import('../salon/data');
    const s = template('launch').shop;
    const ray = new THREE.Ray(new THREE.Vector3(4, 1.6, 2), new THREE.Vector3(1, 0, 0));
    expect(wallHit(ray, s)).toMatchObject({ wall: 'right', along: 2 });
    const back = wallHit(new THREE.Ray(new THREE.Vector3(4, 1.6, 2), new THREE.Vector3(0, 0.1, 1).normalize()), s);
    expect(back?.wall).toBe('back');
    expect(back?.along).toBeCloseTo(4);
  });
  it('헤드스파 세트는 작은 매장에도 안쪽 벽에 들어간다', async () => {
    const { healingSpaZone, template } = await import('../salon/data');
    const { place } = await import('../salon/place');
    const t = template('small');
    const items = healingSpaZone(t.shop).map((it) => place(it, it.x, it.z, t.shop, false));
    for (const it of items) {
      expect(it.x).toBeGreaterThanOrEqual(0);
      expect(it.x).toBeLessThanOrEqual(t.shop.w);
      expect(it.z).toBeLessThanOrEqual(t.shop.d);
    }
  });
});

describe('브랜드 톤', () => {
  it('찰랑 톤은 브랜드 레드만 바꾸고 가구·벽·사용자 색은 그대로 둔다', async () => {
    const { MOODS, moodShop, moodItem } = await import('../salon/mood');
    const { template, BRAND, makeItem } = await import('../salon/data');
    const t = template('launch');
    const sofa = t.items.find((i) => i.kind === 'sofa')!;
    expect(moodItem(sofa, MOODS.charlang)).toBe(sofa);
    expect(moodShop(t.shop, MOODS.charlang)).toBe(t.shop); // 간판 띠가 기본 회색이면 그대로
    const zone = makeItem('zone', { x: 1, z: 1 });
    expect(zone.color).toBe(BRAND.red);
    expect(moodItem(zone, MOODS.charlang).color).toBe('#efe4d0'); // 존 바닥은 아이보리
    expect(moodItem(zone, MOODS.charlang).textColor).toBe('#1b3a2f');
    expect(moodItem(zone, MOODS.rray)).toBe(zone);
    expect(moodShop({ ...t.shop, fascia: BRAND.deep }, MOODS.charlang).fascia).toBe('#1d1e20'); // 간판 띠는 검정
    expect(moodItem({ ...zone, color: '#123456' }, MOODS.charlang).color).toBe('#123456');
  });
});

describe('유리 시트지', () => {
  it('외관 패키지 시트지 2장은 통창 한 칸씩 꽉 차고 5% 비침', async () => {
    const { defaultProject } = await import('../salon/data');
    const { setPkg } = await import('../salon/packages');
    const { glassPanes } = await import('../salon/place');
    const p = setPkg(defaultProject(), 'facade', true);
    const sheets = p.items.filter((i) => i.kind === 'sheet' && i.pkg === 'facade');
    const big = glassPanes(p.shop).filter((q) => q.x1 < p.shop.doorX).sort((a, b) => b.x0 - a.x0);
    const panes = [big[1], big[3]];
    expect(sheets).toHaveLength(2);
    sheets.forEach((s, i) => {
      expect(s.x).toBeCloseTo((panes[i].x0 + panes[i].x1) / 2, 3);
      expect(s.size.w).toBeCloseTo(panes[i].x1 - panes[i].x0, 3);
      expect(s.see).toBe(0.05);
    });
  });
});
