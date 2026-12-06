// 복층: 슬래브(계단 개구부 자동), 앞쪽·왼쪽 수납, 난간
import type { Floorplan } from '../data/floorplan';
import type { DerivedFloorplan, Rect } from '../lib/floorplanGeometry';
import type { Finishes } from '../data/design';
import { useMemo } from 'react';
import { COLORS, getFloorTexture } from './materials';
import { Block, subtractRect, useRepeatTexture } from './primitives';
import { useFixtureSelect } from './Furniture';

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

function Railing({ from, to, axis, at, y, h }: { from: number; to: number; axis: 'x' | 'z'; at: number; y: number; h: number }) {
  if (to - from < 0.02) return null;
  const blk = (a0: number, a1: number, b0: number, b1: number, y0: number, y1: number, color: string, opacity?: number) =>
    axis === 'x' ? (
      <Block x0={a0} x1={a1} z0={b0} z1={b1} y0={y0} y1={y1} color={color} opacity={opacity} metalness={opacity ? 0 : 0.5} roughness={opacity ? 0.05 : 0.4} cast={!opacity} />
    ) : (
      <Block z0={a0} z1={a1} x0={b0} x1={b1} y0={y0} y1={y1} color={color} opacity={opacity} metalness={opacity ? 0 : 0.5} roughness={opacity ? 0.05 : 0.4} cast={!opacity} />
    );
  return (
    <group>
      {/* 유리 패널 + 상부 손스침 */}
      {blk(from, to, at - 0.006, at + 0.006, y + 0.05, y + h - 0.04, COLORS.glass, 0.22)}
      {blk(from, to, at - 0.025, at + 0.025, y + h - 0.04, y + h, '#d8c3a5')}
      {blk(from, to, at - 0.015, at + 0.015, y, y + 0.05, COLORS.dark)}
    </group>
  );
}

export function Loft({ fp, d, finishes }: { fp: Floorplan; d: DerivedFloorplan; finishes: Finishes }) {
  const y0 = fp.heights.underLoftCeiling;
  const y1 = d.loftFloorY;
  const slabs: Rect[] = subtractRect(d.loftArea, d.stairOpening);
  const tex = useMemo(() => getFloorTexture(finishes.floor.loft), [finishes.floor.loft]);
  const wood = useRepeatTexture(tex.get, d.W / tex.unit[0], d.loftZ1 / tex.unit[1]);
  const sh = fp.loft.storageHeight;
  const fs = d.loftFrontStorage;
  const ls = d.loftLeftStorage;
  const op = d.stairOpening;
  const rh = fp.loft.railingHeight;
  const selFront = useFixtureSelect('loftFront');
  const selLeft = useFixtureSelect('loftLeft');

  // 난간: 복층 열린 가장자리(z = loftZ1)와 계단 개구부 옆
  const edgeTo = op && op.z1 >= d.loftZ1 - 1e-6 ? op.x0 : d.W;
  return (
    <group name="loft">
      {slabs.map((r, i) => (
        <group key={i}>
          <Block x0={r.x0} x1={r.x1} z0={r.z0} z1={r.z1} y0={y0} y1={y1 - 0.01} color={finishes.ceiling} roughness={0.95} />
          <Block x0={r.x0} x1={r.x1} z0={r.z0} z1={r.z1} y0={y1 - 0.01} y1={y1} color="#ffffff" map={wood} roughness={0.7} />
        </group>
      ))}
      {/* 앞쪽 수납 (정면 = +z) */}
      {fs.z1 - fs.z0 > 0.01 && (
        <group onPointerDown={selFront}>
          <Block x0={fs.x0} x1={fs.x1} z0={fs.z0} z1={fs.z1 - 0.02} y0={y1} y1={y1 + sh} color={COLORS.cabinet} />
          {range(Math.max(1, Math.round((fs.x1 - Math.max(fs.x0, ls.x1)) / 0.45))).map((i, _, arr) => {
            const x0 = Math.max(fs.x0, ls.x1);
            const w = (fs.x1 - x0) / arr.length;
            return <Block key={i} x0={x0 + i * w + 0.006} x1={x0 + (i + 1) * w - 0.006} z0={fs.z1 - 0.02} z1={fs.z1} y0={y1 + 0.006} y1={y1 + sh - 0.006} color={COLORS.cabinet} roughness={0.55} />;
          })}
        </group>
      )}
      {/* 왼쪽 수납 (정면 = +x) */}
      {ls.x1 - ls.x0 > 0.01 && (
        <group onPointerDown={selLeft}>
          <Block x0={ls.x0} x1={ls.x1 - 0.02} z0={ls.z0} z1={ls.z1} y0={y1} y1={y1 + sh} color={COLORS.cabinet} />
          {range(Math.max(1, Math.round((ls.z1 - ls.z0) / 0.45))).map((i, _, arr) => {
            const w = (ls.z1 - ls.z0) / arr.length;
            return <Block key={i} x0={ls.x1 - 0.02} x1={ls.x1} z0={ls.z0 + i * w + 0.006} z1={ls.z0 + (i + 1) * w - 0.006} y0={y1 + 0.006} y1={y1 + sh - 0.006} color={COLORS.cabinet} roughness={0.55} />;
          })}
        </group>
      )}
      <Railing axis="x" from={ls.x1} to={edgeTo} at={d.loftZ1 - 0.03} y={y1} h={rh} />
      {op && <Railing axis="z" from={op.z0} to={op.z1} at={op.x0 + 0.03} y={y1} h={rh} />}
    </group>
  );
}
