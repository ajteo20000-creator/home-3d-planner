// 외벽(문·창 구멍 포함) + 컷어웨이(카메라 쪽 벽 자동 숨김) + 화장실 내벽
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import type { Finishes } from '../data/design';
import type { Floorplan } from '../data/floorplan';
import { daylight } from '../data/presets';
import { useAppStore } from '../store/useAppStore';
import type { DerivedFloorplan } from '../lib/floorplanGeometry';
import { wallPieces, type WallHole } from '../lib/walls';
import { COLORS } from './materials';
import { Block } from './primitives';

const CUT_HEIGHT = 0.12; // 숨긴 벽 대신 남기는 낮은 턱 높이
const LOW_WALL = 1.2; // 벽 높이 낮추기(심즈 방식)
const CUT_MARGIN = 0.3;

/** 카메라가 이 벽 바깥에 있어서 벽이 숨겨지는가 (벽에 건 물건도 같이 숨긴다) */
export function isWallCut(cam: THREE.Vector3, wall: 'front' | 'back' | 'left' | 'right', W: number, D: number): boolean {
  switch (wall) {
    case 'front':
      return -cam.z > CUT_MARGIN;
    case 'back':
      return cam.z - D > CUT_MARGIN;
    case 'left':
      return -cam.x > CUT_MARGIN;
    default:
      return cam.x - W > CUT_MARGIN;
  }
}

interface WallSpec {
  id: 'front' | 'back' | 'left' | 'right';
  axis: 'x' | 'z'; // 벽이 뻗는 방향
  start: number; // 길이 방향 시작 좌표
  length: number;
  fixed: number; // 벽 안쪽 면 좌표(축에 수직)
  outward: 1 | -1; // 바깥쪽 방향
  holes: WallHole[]; // 길이 방향 좌표는 start 기준
}

function WallMesh({ spec, height, thickness, color }: { spec: WallSpec; height: number; thickness: number; color: string }) {
  const pieces = useMemo(() => wallPieces(spec.length, height, spec.holes), [spec, height]);
  const a = spec.fixed;
  const b = spec.fixed + spec.outward * thickness;
  const [n0, n1] = [Math.min(a, b), Math.max(a, b)];
  return (
    <>
      {pieces.map((p, i) =>
        spec.axis === 'x' ? (
          <Block key={i} x0={spec.start + p.u0} x1={spec.start + p.u1} y0={p.y0} y1={p.y1} z0={n0} z1={n1} color={color} roughness={0.95} />
        ) : (
          <Block key={i} z0={spec.start + p.u0} z1={spec.start + p.u1} y0={p.y0} y1={p.y1} x0={n0} x1={n1} color={color} roughness={0.95} />
        ),
      )}
    </>
  );
}

function CutawayWall({ spec, height, thickness, cutaway, color, children }: { spec: WallSpec; height: number; thickness: number; cutaway: boolean; color: string; children?: ReactNode }) {
  const full = useRef<THREE.Group>(null);
  const stub = useRef<THREE.Group>(null);
  const tmp = useMemo(() => new THREE.Vector3(), []);
  const center = useMemo(() => {
    const mid = spec.start + spec.length / 2;
    return spec.axis === 'x' ? new THREE.Vector3(mid, 0, spec.fixed) : new THREE.Vector3(spec.fixed, 0, mid);
  }, [spec]);
  const normal = useMemo(() => (spec.axis === 'x' ? new THREE.Vector3(0, 0, spec.outward) : new THREE.Vector3(spec.outward, 0, 0)), [spec]);

  // 매 프레임: 카메라가 벽 바깥쪽에 있으면 그 벽을 숨기고 낮은 턱만 남긴다
  useFrame(({ camera }) => {
    if (!full.current || !stub.current) return;
    tmp.copy(camera.position).sub(center);
    tmp.y = 0;
    const outside = cutaway && tmp.dot(normal) > CUT_MARGIN;
    full.current.visible = !outside;
    stub.current.visible = outside;
  });

  return (
    <>
      <group ref={full} name={`wall-${spec.id}`}>
        <WallMesh spec={spec} height={height} thickness={thickness} color={color} />
        {children}
      </group>
      <group ref={stub} visible={false}>
        <WallMesh spec={{ ...spec, holes: spec.holes.filter((h) => h.bottom < 0.01) }} height={CUT_HEIGHT} thickness={thickness} color={COLORS.wallCut} />
      </group>
    </>
  );
}

export function Walls({ fp, d, cutaway, lowWalls, finishes }: { fp: Floorplan; d: DerivedFloorplan; cutaway: boolean; lowWalls: boolean; finishes: Finishes }) {
  const t = fp.wallThickness.exterior;
  const ti = fp.wallThickness.interior;
  const H = lowWalls ? LOW_WALL : fp.heights.openCeiling;
  const { W, D } = d;
  const ed = fp.openings.entranceDoor;
  const win = fp.openings.mainWindow;

  const specs: WallSpec[] = useMemo(
    () => [
      {
        id: 'front',
        axis: 'x',
        start: -t,
        length: W + 2 * t,
        fixed: 0,
        outward: -1,
        holes: [{ from: ed.center - ed.width / 2 + t, to: ed.center + ed.width / 2 + t, bottom: 0, top: ed.height }],
      },
      {
        id: 'back',
        axis: 'x',
        start: -t,
        length: W + 2 * t,
        fixed: D,
        outward: 1,
        holes: [{ from: win.center - win.width / 2 + t, to: win.center + win.width / 2 + t, bottom: win.sill, top: win.sill + win.height }],
      },
      { id: 'left', axis: 'z', start: 0, length: D, fixed: 0, outward: -1, holes: [] },
      { id: 'right', axis: 'z', start: 0, length: D, fixed: W, outward: 1, holes: [] },
    ],
    [t, W, D, ed.center, ed.width, ed.height, win.center, win.width, win.sill, win.height],
  );

  // 화장실 내벽: 두께는 화장실 안쪽으로 준다(복도·메인 공간 치수를 정확히 유지하기 위해)
  const bd = fp.openings.bathDoor;
  const bathH = Math.min(lowWalls ? LOW_WALL : Infinity, fp.heights.underLoftCeiling);
  const bathRight = useMemo(
    () =>
      wallPieces(d.bathroomDepth, bathH, [{ from: bd.from, to: bd.from + bd.width, bottom: 0, top: bd.height }]),
    [d.bathroomDepth, bathH, bd.from, bd.width, bd.height],
  );
  const bx = d.bathroom.x1;

  return (
    <group>
      {specs.map((s) => (
        <CutawayWall key={s.id} spec={s} height={H} thickness={t} cutaway={cutaway} color={finishes.accentWall?.wallId === s.id ? finishes.accentWall.color : finishes.walls}>
          {s.id === 'front' && <EntranceDoor fp={fp} lowWalls={lowWalls} />}
          {s.id === 'back' && (
            <>
              <MainWindow fp={fp} d={d} lowWalls={lowWalls} />
              <Sky fp={fp} d={d} />
            </>
          )}
        </CutawayWall>
      ))}
      {bathRight.map((p, i) => (
        <Block key={`br${i}`} x0={bx - ti} x1={bx} z0={p.u0} z1={p.u1} y0={p.y0} y1={p.y1} color={finishes.walls} roughness={0.95} />
      ))}
      <Block x0={0} x1={bx} z0={d.bathroomDepth - ti} z1={d.bathroomDepth} y0={0} y1={bathH} color={finishes.walls} roughness={0.95} />
      {/* 천장: 아래에서만 보이는 면(위에서 내려다볼 때는 투명) */}
      {!lowWalls && (
        <mesh position={[W / 2, fp.heights.openCeiling, D / 2]} rotation={[Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[W, D]} />
          <meshStandardMaterial color={finishes.ceiling} roughness={0.95} />
        </mesh>
      )}
      <Openings fp={fp} d={d} lowWalls={lowWalls} />
    </group>
  );
}

/** 현관문 (닫힘, 바깥으로 열림) — 현관 벽과 함께 숨김 */
function EntranceDoor({ fp, lowWalls }: { fp: Floorplan; lowWalls: boolean }) {
  const t = fp.wallThickness.exterior;
  const ed = fp.openings.entranceDoor;
  const doorH = lowWalls ? Math.min(ed.height, LOW_WALL) : ed.height;
  return (
    <group>
      <Block x0={ed.center - ed.width / 2} x1={ed.center + ed.width / 2} y0={0} y1={doorH} z0={-t * 0.6} z1={-t * 0.4} color={COLORS.doorEntrance} roughness={0.6} />
      <Block x0={ed.center + ed.width / 2 - 0.12} x1={ed.center + ed.width / 2 - 0.08} y0={1.0} y1={1.04} z0={-t * 0.4} z1={-t * 0.4 + 0.05} color={COLORS.metal} metalness={0.8} roughness={0.3} />
    </group>
  );
}

/** 창틀 + 유리 — 안쪽 벽과 함께 숨김 */
function MainWindow({ fp, d, lowWalls }: { fp: Floorplan; d: DerivedFloorplan; lowWalls: boolean }) {
  const t = fp.wallThickness.exterior;
  const win = fp.openings.mainWindow;
  const winTop = win.sill + win.height;
  if (lowWalls && win.sill >= LOW_WALL) return null;
  const top = lowWalls ? Math.min(winTop, LOW_WALL) : winTop;
  const f = 0.05; // 창틀 두께
  const wx0 = win.center - win.width / 2;
  const wx1 = win.center + win.width / 2;
  const Z0 = d.D, Z1 = d.D + t;
  return (
    <group>
      <Block x0={wx0} x1={wx1} y0={win.sill - f} y1={win.sill} z0={Z0} z1={Z1} color="#ffffff" roughness={0.5} />
      {!lowWalls && <Block x0={wx0} x1={wx1} y0={winTop} y1={winTop + f} z0={Z0} z1={Z1} color="#ffffff" roughness={0.5} />}
      <Block x0={wx0 - f} x1={wx0} y0={win.sill} y1={top} z0={Z0} z1={Z1} color="#ffffff" roughness={0.5} />
      <Block x0={wx1} x1={wx1 + f} y0={win.sill} y1={top} z0={Z0} z1={Z1} color="#ffffff" roughness={0.5} />
      <Block x0={win.center - f / 2} x1={win.center + f / 2} y0={win.sill} y1={top} z0={Z0 + t * 0.4} z1={Z0 + t * 0.6} color="#ffffff" roughness={0.5} />
      <Block x0={wx0} x1={wx1} y0={win.sill} y1={top} z0={Z0 + t * 0.48} z1={Z0 + t * 0.52} color={COLORS.glass} opacity={0.28} roughness={0.05} cast={false} />
    </group>
  );
}

/** 화장실 문: 안쪽으로 90° 열린 상태 */
function Openings({ fp, d, lowWalls }: { fp: Floorplan; d: DerivedFloorplan; lowWalls: boolean }) {
  const ti = fp.wallThickness.interior;
  const bd = fp.openings.bathDoor;
  const bx = d.bathroom.x1;
  const h = lowWalls ? Math.min(bd.height, LOW_WALL) : bd.height;
  const hingeZ = bd.from + bd.width;
  return <Block x0={bx - ti - bd.width} x1={bx - ti} y0={0} y1={h} z0={hingeZ - 0.04} z1={hingeZ} color={COLORS.doorInner} roughness={0.7} />;
}

/** 창밖 하늘: 시간대에 따라 색이 바뀐다 (안쪽 벽이 보일 때만 함께 보임) */
function Sky({ fp, d }: { fp: Floorplan; d: DerivedFloorplan }) {
  const hour = useAppStore((s) => s.design.lighting.timeOfDay);
  const sky = daylight(hour).sky;
  const win = fp.openings.mainWindow;
  return (
    <mesh position={[win.center, win.sill + win.height / 2, d.D + fp.wallThickness.exterior + 0.6]} rotation={[0, Math.PI, 0]}>
      <planeGeometry args={[win.width + 1.6, win.height + 1.4]} />
      <meshBasicMaterial color={sky} toneMapped={false} />
    </mesh>
  );
}
