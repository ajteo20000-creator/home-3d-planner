// 계단: 단수 파라미터에 따라 디딤판을 쌓고, 열린 쪽에 손잡이를 단다
import type { DerivedFloorplan } from '../lib/floorplanGeometry';
import { COLORS } from './materials';
import { Block } from './primitives';

export function Stairs({ d }: { d: DerivedFloorplan }) {
  const s = d.stairs;
  const first = d.steps[0];
  const last = d.steps[d.steps.length - 1];
  // 손잡이: 첫 단 앞 → 마지막 단 사이를 비스듬히
  const hx = s.x0 + 0.03;
  const zA = (first.z0 + first.z1) / 2;
  const zB = (last.z0 + last.z1) / 2;
  const yA = first.top + 0.9;
  const yB = last.top + 0.9;
  const len = Math.hypot(zB - zA, yB - yA);
  const angle = Math.atan2(yB - yA, zB - zA);
  return (
    <group name="stairs">
      {d.steps.map((st, i) => (
        <group key={i}>
          {/* 단 몸통(챌판) */}
          <Block x0={st.x0} x1={st.x1} z0={st.z0} z1={st.z1} y0={0} y1={st.top - 0.03} color={COLORS.stairRiser} roughness={0.8} />
          {/* 디딤판(원목) */}
          <Block x0={st.x0} x1={st.x1} z0={st.z0 - 0.01} z1={st.z1 + 0.01} y0={st.top - 0.03} y1={st.top} color={COLORS.stairWood} roughness={0.6} />
        </group>
      ))}
      <mesh position={[hx, (yA + yB) / 2, (zA + zB) / 2]} rotation={[-angle, 0, 0]} castShadow>
        <boxGeometry args={[0.04, 0.04, len]} />
        <meshStandardMaterial color={COLORS.stairWood} roughness={0.5} />
      </mesh>
      {d.steps.filter((_, i) => i % 3 === 0 || i === d.steps.length - 1).map((st, i) => (
        <Block key={i} x0={hx - 0.008} x1={hx + 0.008} z0={(st.z0 + st.z1) / 2 - 0.008} z1={(st.z0 + st.z1) / 2 + 0.008} y0={st.top} y1={st.top + 0.9} color={COLORS.dark} metalness={0.6} roughness={0.4} />
      ))}
    </group>
  );
}
