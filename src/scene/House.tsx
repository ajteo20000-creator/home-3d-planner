// 집 전체: 도면 config → 파생값 → 3D 조각들
import { useMemo } from 'react';
import { deriveFloorplan } from '../lib/floorplanGeometry';
import { useAppStore } from '../store/useAppStore';
import { Bathroom, Fridge, Kitchen, StorageAndBoiler } from './Fixtures';
import { Loft } from './Loft';
import { COLORS, getFloorTexture, getTileTexture } from './materials';
import { CeilingLights } from './Lights';
import { Block, RectBlock, useRepeatTexture } from './primitives';
import { Stairs } from './Stairs';
import { Walls } from './Walls';
import { Furniture, useFixtureSelect } from './Furniture';

const getBathTile = () => getTileTexture(COLORS.bathTile);

export function House() {
  const fp = useAppStore((s) => s.floorplan);
  const levelView = useAppStore((s) => s.levelView);
  const cutaway = useAppStore((s) => s.cutaway);
  const lowWalls = useAppStore((s) => s.lowWalls);
  const finishes = useAppStore((s) => s.design.finishes);
  const d = useMemo(() => deriveFloorplan(fp), [fp]);

  const groundTex = useMemo(() => getFloorTexture(finishes.floor.ground), [finishes.floor.ground]);
  const entTex = useMemo(() => getFloorTexture(finishes.floor.entrance), [finishes.floor.entrance]);
  const wood = useRepeatTexture(groundTex.get, d.W / groundTex.unit[0], d.D / groundTex.unit[1]);
  const bathTile = useRepeatTexture(getBathTile, d.bathroom.x1 / 0.3, d.bathroom.z1 / 0.3);
  const entTile = useRepeatTexture(entTex.get, (d.entranceTile.x1 - d.entranceTile.x0) / entTex.unit[0], (d.entranceTile.z1 - d.entranceTile.z0) / entTex.unit[1]);
  const t = fp.wallThickness.exterior;

  const showLoft = levelView !== 'ground';
  const sel = {
    bathroom: useFixtureSelect('bathroom'),
    kitchen: useFixtureSelect('kitchen'),
    fridge: useFixtureSelect('fridge'),
    stairs: useFixtureSelect('stairs'),
    storage: useFixtureSelect('storage'),
  };
  const showGroundFixtures = levelView !== 'loft';

  return (
    <group>
      {/* 바닥: 마루 / 화장실 타일 / 현관 타일 */}
      <Block x0={-t} x1={d.W + t} z0={-t} z1={d.D + t} y0={-0.06} y1={-0.002} color="#cfcac2" cast={false} />
      <Block x0={0} x1={d.W} z0={0} z1={d.D} y0={-0.002} y1={0} color="#ffffff" map={wood} roughness={0.7} cast={false} />
      <RectBlock r={d.bathroom} y0={0} y1={0.003} color="#ffffff" map={bathTile} roughness={0.35} cast={false} />
      <RectBlock r={d.entranceTile} y0={0} y1={0.003 + fp.entranceTile.step} color="#ffffff" map={entTile} roughness={0.5} cast={false} />

      <Walls fp={fp} d={d} cutaway={cutaway} lowWalls={lowWalls} finishes={finishes} />
      <CeilingLights />
      <group onPointerDown={sel.stairs}>
        <Stairs d={d} />
      </group>
      {showGroundFixtures && (
        <group>
          <group onPointerDown={sel.bathroom}>
            <Bathroom d={d} fp={fp} />
          </group>
          <group onPointerDown={sel.kitchen}>
            <Kitchen d={d} fp={fp} />
          </group>
          <group onPointerDown={sel.fridge}>
            <Fridge d={d} fp={fp} />
          </group>
          <group onPointerDown={sel.storage}>
            <StorageAndBoiler d={d} fp={fp} />
          </group>
        </group>
      )}
      {showLoft && <Loft fp={fp} d={d} finishes={finishes} />}
      <Furniture />
    </group>
  );
}
