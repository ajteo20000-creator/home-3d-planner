// 고정물: 화장실(변기·세면대·샤워), 주방, 냉장고, 수납장, 보일러장
import { RoundedBox } from '@react-three/drei';
import type { Floorplan } from '../data/floorplan';
import type { DerivedFloorplan } from '../lib/floorplanGeometry';
import { COLORS } from './materials';
import { Block } from './primitives';

const GAP = 0.006; // 문짝 사이 틈

/** 문짝이 여러 장 달린 장 (정면이 -x 방향, 즉 방 쪽) */
function CabinetFrontX({ x, z0, z1, y0, y1, doors, color = COLORS.cabinet }: { x: number; z0: number; z1: number; y0: number; y1: number; doors: number; color?: string }) {
  const w = (z1 - z0) / doors;
  return (
    <>
      {Array.from({ length: doors }, (_, i) => (
        <group key={i}>
          <Block x0={x - 0.02} x1={x} z0={z0 + i * w + GAP} z1={z0 + (i + 1) * w - GAP} y0={y0 + GAP} y1={y1 - GAP} color={color} roughness={0.55} />
          {/* 손잡이 홈 */}
          <Block x0={x - 0.025} x1={x - 0.02} z0={z0 + i * w + (i % 2 ? 0.03 : w - 0.05)} z1={z0 + i * w + (i % 2 ? 0.05 : w - 0.03)} y0={y0 + (y1 - y0) * 0.45} y1={y0 + (y1 - y0) * 0.55} color={COLORS.metal} metalness={0.7} roughness={0.35} />
        </group>
      ))}
    </>
  );
}

export function Bathroom({ d, fp }: { d: DerivedFloorplan; fp: Floorplan }) {
  const ti = fp.wallThickness.interior;
  const innerX1 = d.bathroom.x1 - ti;
  const innerZ1 = d.bathroom.z1 - ti;
  // 샤워 공간: 현관 쪽 왼쪽 모서리
  const sw = Math.min(0.9, innerX1 * 0.6);
  const sd = Math.min(0.9, innerZ1 * 0.4);
  // 변기: 왼쪽 벽, 샤워 공간 아래
  const tz = Math.min(sd + 0.55, innerZ1 - 0.35);
  // 세면대: 현관 벽, 오른쪽
  const sx = Math.min(innerX1 - 0.3, sw + 0.35);
  return (
    <group name="bathroom">
      {/* 샤워 */}
      <Block x0={0} x1={sw} z0={0} z1={sd} y0={0} y1={0.03} color="#e8eaeb" roughness={0.4} />
      <Block x0={sw - 0.01} x1={sw} z0={0} z1={sd} y0={0.03} y1={1.95} color={COLORS.glass} opacity={0.25} roughness={0.05} cast={false} />
      <Block x0={0.02} x1={0.05} z0={sd / 2 - 0.015} z1={sd / 2 + 0.015} y0={0.9} y1={2.0} color={COLORS.metal} metalness={0.9} roughness={0.25} />
      <mesh position={[0.15, 2.0, sd / 2]} castShadow>
        <cylinderGeometry args={[0.1, 0.1, 0.02, 24]} />
        <meshStandardMaterial color={COLORS.metal} metalness={0.9} roughness={0.25} />
      </mesh>
      {/* 변기 */}
      <group position={[0, 0, tz]}>
        <RoundedBox args={[0.18, 0.38, 0.4]} radius={0.04} position={[0.09, 0.6, 0]} castShadow receiveShadow>
          <meshStandardMaterial color={COLORS.ceramic} roughness={0.25} />
        </RoundedBox>
        <mesh position={[0.43, 0.2, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.17, 0.14, 0.4, 28]} />
          <meshStandardMaterial color={COLORS.ceramic} roughness={0.25} />
        </mesh>
        <mesh position={[0.45, 0.41, 0]} scale={[1.2, 1, 1]} castShadow>
          <cylinderGeometry args={[0.18, 0.18, 0.03, 28]} />
          <meshStandardMaterial color={COLORS.ceramic} roughness={0.25} />
        </mesh>
      </group>
      {/* 세면대 */}
      <group position={[sx, 0, 0]}>
        <Block x0={-0.25} x1={0.25} z0={0} z1={0.42} y0={0.45} y1={0.82} color="#e4e0da" roughness={0.6} />
        <RoundedBox args={[0.5, 0.06, 0.44]} radius={0.02} position={[0, 0.85, 0.22]} castShadow receiveShadow>
          <meshStandardMaterial color={COLORS.ceramic} roughness={0.2} />
        </RoundedBox>
        <Block x0={-0.22} x1={0.22} z0={0} z1={0.02} y0={1.0} y1={1.7} color="#dfe9ee" metalness={0.6} roughness={0.08} />
      </group>
    </group>
  );
}

export function Kitchen({ d, fp }: { d: DerivedFloorplan; fp: Floorplan }) {
  const k = d.kitchen;
  const W = d.W;
  const ch = fp.rightColumn.counterHeight;
  const len = k.z1 - k.z0;
  const doors = Math.max(1, Math.round(len / 0.45));
  const upperY0 = Math.min(1.45, fp.heights.underLoftCeiling - 0.6);
  const upperY1 = fp.heights.underLoftCeiling - 0.05;
  const upperDepth = 0.35;
  const sinkZ = k.z0 + len * 0.3;
  const cookZ = k.z0 + len * 0.75;
  return (
    <group name="kitchen">
      {/* 하부장 몸통 + 걸레받이 */}
      <Block x0={k.x0 + 0.05} x1={W} z0={k.z0} z1={k.z1} y0={0} y1={0.1} color={COLORS.cabinetGap} />
      <Block x0={k.x0 + 0.02} x1={W} z0={k.z0} z1={k.z1} y0={0.1} y1={ch - 0.03} color={COLORS.cabinet} />
      <CabinetFrontX x={k.x0 + 0.02} z0={k.z0} z1={k.z1} y0={0.1} y1={ch - 0.03} doors={doors} />
      {/* 상판 */}
      <Block x0={k.x0} x1={W} z0={k.z0} z1={k.z1} y0={ch - 0.03} y1={ch} color={COLORS.counter} roughness={0.35} />
      {/* 싱크볼 + 수전 */}
      <Block x0={k.x0 + 0.08} x1={W - 0.12} z0={sinkZ - 0.25} z1={sinkZ + 0.25} y0={ch - 0.005} y1={ch + 0.001} color="#a9adb0" metalness={0.8} roughness={0.3} cast={false} />
      <Block x0={W - 0.1} x1={W - 0.07} z0={sinkZ - 0.015} z1={sinkZ + 0.015} y0={ch} y1={ch + 0.3} color={COLORS.metal} metalness={0.9} roughness={0.2} />
      <Block x0={W - 0.25} x1={W - 0.07} z0={sinkZ - 0.012} z1={sinkZ + 0.012} y0={ch + 0.28} y1={ch + 0.3} color={COLORS.metal} metalness={0.9} roughness={0.2} />
      {/* 2구 쿡탑 */}
      <Block x0={k.x0 + 0.06} x1={W - 0.08} z0={cookZ - 0.3} z1={cookZ + 0.3} y0={ch} y1={ch + 0.008} color={COLORS.dark} roughness={0.15} />
      {[-0.14, 0.14].map((o) => (
        <mesh key={o} position={[(k.x0 + W) / 2 - 0.01, ch + 0.009, cookZ + o]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.07, 0.085, 32]} />
          <meshStandardMaterial color="#555" roughness={0.3} />
        </mesh>
      ))}
      {/* 상부장 */}
      <Block x0={W - upperDepth + 0.02} x1={W} z0={k.z0} z1={k.z1} y0={upperY0} y1={upperY1} color={COLORS.cabinet} />
      <CabinetFrontX x={W - upperDepth + 0.02} z0={k.z0} z1={k.z1} y0={upperY0} y1={upperY1} doors={doors} />
      {/* 상부장 아래 간접등 띠 */}
      <Block x0={W - upperDepth + 0.04} x1={W - upperDepth + 0.07} z0={k.z0 + 0.05} z1={k.z1 - 0.05} y0={upperY0 - 0.01} y1={upperY0} color="#fff6e0" cast={false} />
    </group>
  );
}

export function Fridge({ d, fp }: { d: DerivedFloorplan; fp: Floorplan }) {
  const f = d.fridge;
  const h = fp.rightColumn.fridgeHeight;
  const w = f.z1 - f.z0 - 0.04;
  const dep = f.x1 - f.x0 - 0.02;
  return (
    <group name="fridge" position={[f.x1 - dep / 2, 0, (f.z0 + f.z1) / 2]}>
      <RoundedBox args={[dep, h, w]} radius={0.03} position={[0, h / 2, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#e6e8e9" roughness={0.3} metalness={0.25} />
      </RoundedBox>
      {/* 냉동/냉장 문 경계 + 손잡이 */}
      <Block x0={-dep / 2 - 0.002} x1={-dep / 2 + 0.002} z0={-w / 2 + 0.01} z1={w / 2 - 0.01} y0={h * 0.62} y1={h * 0.625} color="#9ea2a5" cast={false} />
      <Block x0={-dep / 2 - 0.035} x1={-dep / 2} z0={w / 2 - 0.07} z1={w / 2 - 0.05} y0={h * 0.3} y1={h * 0.58} color={COLORS.metal} metalness={0.8} roughness={0.25} />
      <Block x0={-dep / 2 - 0.035} x1={-dep / 2} z0={w / 2 - 0.07} z1={w / 2 - 0.05} y0={h * 0.66} y1={h * 0.85} color={COLORS.metal} metalness={0.8} roughness={0.25} />
    </group>
  );
}

export function StorageAndBoiler({ d, fp }: { d: DerivedFloorplan; fp: Floorplan }) {
  const s = d.storage;
  const b = d.boiler;
  const H = fp.heights.openCeiling;
  return (
    <group name="storage">
      <Block x0={s.x0 + 0.02} x1={s.x1} z0={s.z0} z1={s.z1} y0={0} y1={H} color={COLORS.cabinet} />
      <CabinetFrontX x={s.x0 + 0.02} z0={s.z0} z1={s.z1} y0={0.05} y1={H * 0.62} doors={2} />
      <CabinetFrontX x={s.x0 + 0.02} z0={s.z0} z1={s.z1} y0={H * 0.62} y1={H} doors={2} />
      <Block x0={b.x0 + 0.02} x1={b.x1} z0={b.z0} z1={b.z1} y0={0} y1={H} color={COLORS.boiler} />
      <CabinetFrontX x={b.x0 + 0.02} z0={b.z0} z1={b.z1} y0={0.05} y1={H * 0.62} doors={1} color={COLORS.boiler} />
      <CabinetFrontX x={b.x0 + 0.02} z0={b.z0} z1={b.z1} y0={H * 0.62} y1={H} doors={1} color={COLORS.boiler} />
      {/* 보일러장 환기 루버 */}
      {[0, 1, 2, 3, 4].map((i) => (
        <Block key={i} x0={b.x0 - 0.005} x1={b.x0 + 0.002} z0={b.z0 + 0.12} z1={b.z1 - 0.12} y0={1.55 + i * 0.05} y1={1.565 + i * 0.05} color="#bdb9b2" cast={false} />
      ))}
    </group>
  );
}
