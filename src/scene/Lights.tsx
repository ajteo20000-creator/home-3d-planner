// 조명: 시간대별 햇빛·하늘빛, 기본 천장등 3개, 색온도 (SPEC 5-5)
import { useThree } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { isLightOn } from '../data/design';
import { daylight, kelvinToHex } from '../data/presets';
import { deriveFloorplan } from '../lib/floorplanGeometry';
import { useAppStore } from '../store/useAppStore';

const isMobile = () => typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches;

/** 실내 조명 기본 세기(칸델라) */
export const LIGHT_POWER = { ceiling: 5, lamp: 2.6, pendant: 3.2, led: 1.2 };

export function SceneLights({ shadowSize }: { shadowSize?: number }) {
  const fp = useAppStore((s) => s.floorplan);
  const hour = useAppStore((s) => s.design.lighting.timeOfDay);
  const d = useMemo(() => deriveFloorplan(fp), [fp]);
  const dl = useMemo(() => daylight(hour), [hour]);
  const scene = useThree((s) => s.scene);
  const invalidate = useThree((s) => s.invalidate);
  // 환경광(반사·간접광) 세기도 시간대에 맞춘다
  useEffect(() => {
    scene.environmentIntensity = dl.envIntensity;
    invalidate();
  }, [scene, dl.envIntensity, invalidate]);
  const mapSize = shadowSize ?? (isMobile() ? 1024 : 2048);
  const [sx, sy, sz] = dl.sunDir;
  return (
    <>
      <hemisphereLight args={['#fff8ef', '#b8ad9f', dl.hemiIntensity]} />
      {/* 창 쪽(안쪽 벽)에서 들어오는 햇빛. 아침엔 오른쪽, 저녁엔 왼쪽에서 낮게 */}
      <directionalLight
        position={[d.W / 2 + sx, sy, d.D + sz]}
        intensity={dl.sunIntensity}
        color={dl.sunColor}
        castShadow={dl.sunIntensity > 0.05}
        shadow-mapSize={[mapSize, mapSize]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-camera-left={-6}
        shadow-camera-right={6}
        shadow-camera-top={6}
        shadow-camera-bottom={-6}
        shadow-camera-near={1}
        shadow-camera-far={30}
      >
        <object3D attach="target" position={[d.W / 2, 0, d.D / 2]} />
      </directionalLight>
    </>
  );
}

/** 기본 천장등 3개 (1층 오픈 / 복층 아래 / 복층) */
export function CeilingLights() {
  const fp = useAppStore((s) => s.floorplan);
  const lighting = useAppStore((s) => s.design.lighting);
  const levelView = useAppStore((s) => s.levelView);
  const d = useMemo(() => deriveFloorplan(fp), [fp]);
  const color = kelvinToHex(lighting.colorTempK);
  const spots = [
    { id: 'ceil-open', x: d.W / 2, z: (d.loftZ1 + d.D) / 2, y: fp.heights.openCeiling, show: true },
    { id: 'ceil-under', x: (d.mainSpace.x0 + d.mainSpace.x1) / 2, z: (d.bathroomDepth + d.loftZ1) / 2, y: fp.heights.underLoftCeiling, show: levelView !== 'loft' },
    { id: 'ceil-loft', x: (d.loftUsable.x0 + d.loftUsable.x1) / 2, z: (d.loftUsable.z0 + d.loftUsable.z1) / 2, y: d.loftCeilingY, show: levelView !== 'ground' },
  ];
  return (
    <group>
      {spots.map((s) => {
        const on = isLightOn(lighting, s.id);
        return (
          <group key={s.id} position={[s.x, s.y, s.z]} visible={s.show}>
            <mesh position={[0, -0.015, 0]}>
              <cylinderGeometry args={[0.16, 0.16, 0.03, 32]} />
              <meshStandardMaterial color="#ffffff" emissive={on ? color : '#000000'} emissiveIntensity={on ? 1.4 : 0} roughness={0.6} />
            </mesh>
            {on && s.show && <pointLight position={[0, -0.25, 0]} intensity={LIGHT_POWER.ceiling} distance={7} decay={1.6} color={color} />}
          </group>
        );
      })}
    </group>
  );
}
