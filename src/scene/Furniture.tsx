// 배치한 가구: 그리기, 탭 선택, 드래그 이동, 선택 표시(치수·거리·플로팅 버튼)
import { Html, Line } from '@react-three/drei';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import type { Group } from 'three';
import { isWallCut } from './Walls';
import { Vector3 } from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { catalogById } from '../data/catalog';
import { isLightOn, type PlacedItem } from '../data/design';
import { kelvinToHex } from '../data/presets';
import { baseY } from '../lib/mounts';
import { useChecks } from '../store/useChecks';
import { distancesFor } from '../lib/distances';
import { deriveFloorplan } from '../lib/floorplanGeometry';
import { corners } from '../lib/geometry';
import { fixturesFor, levelCtx, loftFixtures } from '../lib/levels';
import { footprintOf } from '../lib/placement';
import { mToCm } from '../lib/units';
import { beginDrag, dragTo, endDrag, useAppStore } from '../store/useAppStore';
import { FurnitureModel } from './furniture/models';
import { rayToFloor, sceneApi } from './sceneApi';
import { ItemActions } from '../ui/ItemActions';

const ACCENT = '#2f6b5b';
const DANGER = '#e5484d';


/** 화면 좌표 ↔ 바닥 좌표 다리 + 드래그 처리 */
export function DragManager() {
  const camera = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  const controls = useThree((s) => s.controls) as OrbitControlsImpl | null;

  useEffect(() => {
    const toNdc = (cx: number, cy: number) => {
      const r = gl.domElement.getBoundingClientRect();
      return [((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1] as const;
    };
    sceneApi.screenToFloor = (cx, cy, y) => {
      const [nx, ny] = toNdc(cx, cy);
      return rayToFloor(camera, nx, ny, y);
    };
    sceneApi.centerToFloor = (y) => rayToFloor(camera, 0, 0, y);
    // 화면 테스트(Playwright)용: 가구 중심의 화면 좌표
    (window as unknown as { __home3d?: unknown }).__home3d = {
      itemScreen: (id: string) => {
        const s = useAppStore.getState();
        const it = s.design.items.find((i) => i.id === id);
        if (!it) return null;
        const ctx = levelCtx(s.floorplan, deriveFloorplan(s.floorplan), it.level);
        const y = ctx.floorY + baseY(it, s.design.items, ctx) + it.size.h * 0.6;
        const v = new Vector3(it.x, y, it.z).project(camera);
        const r = gl.domElement.getBoundingClientRect();
        return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height };
      },
    };
    return () => {
      sceneApi.screenToFloor = null;
      sceneApi.centerToFloor = null;
    };
  }, [camera, gl]);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const d = dragState.current;
      if (!d || e.pointerId !== d.pointerId) return;
      if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 4) return;
      d.moved = true;
      const p = sceneApi.screenToFloor?.(e.clientX, e.clientY, d.floorY);
      if (p) {
        dragTo(d.id, p.x + d.ox, p.z + d.oz);
        invalidate();
      }
    };
    const onUp = (e: PointerEvent) => {
      const d = dragState.current;
      if (!d || e.pointerId !== d.pointerId) return;
      dragState.current = null;
      endDrag(d.id);
      if (controls) controls.enabled = true;
      invalidate();
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [controls, invalidate]);

  // 가구 위에서 누르면 카메라 조작을 끄고 드래그 시작
  useEffect(() => {
    startDrag.current = (e, it, floorY) => {
      if (!beginDrag(it.id)) return;
      if (controls) controls.enabled = false;
      const p = sceneApi.screenToFloor?.(e.clientX, e.clientY, floorY);
      dragState.current = { id: it.id, pointerId: e.pointerId, floorY, ox: p ? it.x - p.x : 0, oz: p ? it.z - p.z : 0, sx: e.clientX, sy: e.clientY, moved: false };
    };
  }, [controls]);
  return null;
}

const dragState = { current: null as null | { id: string; pointerId: number; floorY: number; ox: number; oz: number; sx: number; sy: number; moved: boolean } };
const startDrag = { current: null as null | ((e: PointerEvent, it: PlacedItem, floorY: number) => void) };

function Item({ it, floorY, y, bad, on, light }: { it: PlacedItem; floorY: number; y: number; bad: boolean; on?: boolean; light?: string }) {
  const select = useAppStore((s) => s.select);
  const cat = catalogById(it.catalogId);
  const ref = useRef<Group>(null);
  const cutaway = useAppStore((s) => s.cutaway);
  const fp = useAppStore((s) => s.floorplan);
  const dims = useMemo(() => deriveFloorplan(fp), [fp]);
  // 벽에 건 물건: 그 벽이 컷어웨이로 숨겨지면 같이 숨긴다
  const wall = cat.mount === 'wall' ? (({ 0: 'front', 90: 'left', 180: 'back', 270: 'right' }) as const)[Math.round(it.rotationDeg) as 0 | 90 | 180 | 270] : undefined;
  useFrame(({ camera }) => {
    if (!ref.current || !wall) return;
    ref.current.visible = !(cutaway && isWallCut(camera.position, wall, dims.W, dims.D));
  });
  const onDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    select(it.id);
    startDrag.current?.(e.nativeEvent, it, floorY);
  };
  return (
    <group ref={ref} position={[it.x, floorY + y, it.z]} rotation={[0, (it.rotationDeg * Math.PI) / 180, 0]} onPointerDown={onDown} name={`item-${it.id}`}>
      <FurnitureModel item={it} model={cat.model} on={on} light={light} />
      {bad && (
        <mesh position={[0, 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[it.size.w + 0.04, it.size.d + 0.04]} />
          <meshBasicMaterial color={DANGER} transparent opacity={0.35} depthWrite={false} />
        </mesh>
      )}
    </group>
  );
}

export function Furniture() {
  const items = useAppStore((s) => s.design.items);
  const fp = useAppStore((s) => s.floorplan);
  const levelView = useAppStore((s) => s.levelView);
  const d = useMemo(() => deriveFloorplan(fp), [fp]);
  const issues = useChecks();
  const bad = useMemo(() => new Set(issues.filter((i) => i.severity === 'red').map((i) => i.itemId)), [issues]);
  const lighting = useAppStore((s) => s.design.lighting);
  const light = kelvinToHex(lighting.colorTempK);
  const ctxs = useMemo(() => ({ ground: levelCtx(fp, d, 'ground'), loft: levelCtx(fp, d, 'loft') }), [fp, d]);
  const visible = items.filter((it) => (levelView === 'ground' ? it.level === 'ground' : levelView === 'loft' ? it.level === 'loft' : true));
  return (
    <group>
      {visible.map((it) => {
        const ctx = ctxs[it.level];
        const isLight = catalogById(it.catalogId).isLight;
        return <Item key={it.id} it={it} floorY={ctx.floorY} y={baseY(it, items, ctx)} bad={bad.has(it.id)} on={isLight && isLightOn(lighting, it.id)} light={light} />;
      })}
      <Selection />
      <Guides />
    </group>
  );
}

/** 상자 테두리 선 (로컬 좌표) */
function BoxEdges({ w, d, h, color }: { w: number; d: number; h: number; color: string }) {
  const x = w / 2 + 0.01, z = d / 2 + 0.01, y0 = 0.005, y1 = h + 0.01;
  const pts: [number, number, number][] = [];
  const ring = (y: number) => [[-x, y, -z], [x, y, -z], [x, y, z], [-x, y, z], [-x, y, -z]] as [number, number, number][];
  pts.push(...ring(y0));
  return (
    <group>
      <Line points={pts} color={color} lineWidth={2.5} />
      <Line points={ring(y1)} color={color} lineWidth={1.5} />
      {[[-x, -z], [x, -z], [x, z], [-x, z]].map(([a, b], i) => (
        <Line key={i} points={[[a, y0, b], [a, y1, b]]} color={color} lineWidth={1.5} />
      ))}
    </group>
  );
}

const labelCls = 'pointer-events-none whitespace-nowrap rounded-md px-1.5 py-0.5 text-[11px] font-bold tabular-nums shadow-sm';

function Selection() {
  const selectedId = useAppStore((s) => s.selectedId);
  const items = useAppStore((s) => s.design.items);
  const fp = useAppStore((s) => s.floorplan);
  const dragging = useAppStore((s) => s.dragging);
  const d = useMemo(() => deriveFloorplan(fp), [fp]);
  const issues = useChecks();
  if (!selectedId) return null;

  if (selectedId.startsWith('fixture:')) {
    const fid = selectedId.slice(8);
    const s = [...fixturesFor(fp, d), ...loftFixtures(fp, d)].find((f) => f.id === fid);
    if (!s || s.y0 === undefined || s.y1 === undefined) return null;
    const r = s.rect;
    return (
      <group position={[(r.x0 + r.x1) / 2, s.y0, (r.z0 + r.z1) / 2]}>
        <BoxEdges w={r.x1 - r.x0} d={r.z1 - r.z0} h={s.y1 - s.y0} color="#8a9097" />
        <Html position={[0, s.y1 - s.y0 + 0.12, 0]} center zIndexRange={[20, 0]}>
          <div className={`${labelCls} bg-[var(--panel)] text-[var(--text)]`}>🔒 {s.name} · 고정물</div>
        </Html>
      </group>
    );
  }

  const it = items.find((i) => i.id === selectedId);
  if (!it) return null;
  const ctx = levelCtx(fp, d, it.level);
  const floorY = ctx.floorY + baseY(it, items, ctx);
  const others = items.filter((o) => o.id !== it.id && o.level === it.level).map(footprintOf);
  const lines = distancesFor(footprintOf(it), ctx, others);
  const isBad = issues.some((i) => i.itemId === it.id && i.severity === 'red');
  const color = isBad ? DANGER : ACCENT;
  const ly = floorY + 0.03;
  return (
    <group>
      <group position={[it.x, floorY, it.z]} rotation={[0, (it.rotationDeg * Math.PI) / 180, 0]}>
        <BoxEdges w={it.size.w} d={it.size.d} h={it.size.h} color={color} />
      </group>
      <Html position={[it.x, floorY + it.size.h + 0.15, it.z]} center zIndexRange={[20, 0]}>
        <div className={labelCls} style={{ background: color, color: '#fff' }} data-testid="size-label">
          {mToCm(it.size.w)}×{mToCm(it.size.d)}×{mToCm(it.size.h)}
        </div>
      </Html>
      {lines.map((l) => {
        const mid: [number, number, number] = [(l.from[0] + l.to[0]) / 2, ly, (l.from[1] + l.to[1]) / 2];
        return (
          <group key={l.dir}>
            <Line points={[[l.from[0], ly, l.from[1]], [l.to[0], ly, l.to[1]]]} color={color} lineWidth={1.5} dashed dashSize={0.05} gapSize={0.03} />
            <Html position={mid} center zIndexRange={[20, 0]}>
              <div className={`${labelCls} bg-[var(--panel)] text-[var(--text)]`}>{mToCm(l.dist)}</div>
            </Html>
          </group>
        );
      })}
      {!dragging && (
        <Html position={[it.x, floorY, it.z]} center zIndexRange={[30, 0]} style={{ pointerEvents: 'none' }}>
          <ItemActions id={it.id} />
        </Html>
      )}
      {/* 바닥 모서리 표시 (회전 확인용) */}
      <Line points={[...corners(footprintOf(it)).map(([x, z]) => [x, ly - 0.02, z] as [number, number, number]), [corners(footprintOf(it))[0][0], ly - 0.02, corners(footprintOf(it))[0][1]]]} color={color} lineWidth={1} transparent opacity={0.5} />
    </group>
  );
}

function Guides() {
  const guides = useAppStore((s) => s.guides);
  const selectedId = useAppStore((s) => s.selectedId);
  const items = useAppStore((s) => s.design.items);
  const fp = useAppStore((s) => s.floorplan);
  const it = items.find((i) => i.id === selectedId);
  if (!it || !guides.length) return null;
  const y = (it.level === 'loft' ? deriveFloorplan(fp).loftFloorY : 0) + 0.02;
  return (
    <group>
      {guides.map((g, i) => (
        <Line key={i} points={g.axis === 'x' ? [[g.at, y, g.from - 0.3], [g.at, y, g.to + 0.3]] : [[g.from - 0.3, y, g.at], [g.to + 0.3, y, g.at]]} color="#3b82f6" lineWidth={1.5} />
      ))}
    </group>
  );
}

/** 고정물 그룹을 탭하면 선택(움직이지는 않음) */
export function useFixtureSelect(id: string) {
  const select = useAppStore((s) => s.select);
  return (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    select(`fixture:${id}`);
  };
}

