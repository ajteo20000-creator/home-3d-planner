// 3D 캔버스: 조명, 환경광(코드 생성), 카메라 조작
import { Environment, Lightformer, OrbitControls } from '@react-three/drei';
import { Canvas, useThree } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { deriveFloorplan } from '../lib/floorplanGeometry';
import { useAppStore } from '../store/useAppStore';
import { House } from './House';
import { DragManager } from './Furniture';
import { SceneLights } from './Lights';
import * as THREE from 'three';

const isMobile = () => typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches;

/** 층 보기가 바뀌면 카메라가 바라보는 중심을 옮긴다 */
function CameraRig() {
  const fp = useAppStore((s) => s.floorplan);
  const levelView = useAppStore((s) => s.levelView);
  const d = useMemo(() => deriveFloorplan(fp), [fp]);
  const controls = useThree((s) => s.controls) as OrbitControlsImpl | null;
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    if (!controls) return;
    const y = levelView === 'loft' ? d.loftFloorY + 0.3 : levelView === 'ground' ? 0.6 : 1.0;
    const z = levelView === 'loft' ? d.loftZ1 / 2 + 0.3 : d.D / 2;
    controls.target.set(d.W / 2, y, z);
    controls.update();
    invalidate();
  }, [controls, levelView, d, invalidate]);
  return null;
}

export function Scene() {
  const fp = useAppStore((s) => s.floorplan);
  const quality = useAppStore((s) => s.quality);
  const d = useMemo(() => deriveFloorplan(fp), [fp]);
  // 품질: 절전 = 그림자 끄고 dpr 1 / 고품질 = 부드러운 그림자·큰 그림자맵 / 자동 = 기기에 맞게
  const low = quality === 'low';
  const shadowSize = quality === 'high' ? (isMobile() ? 2048 : 4096) : undefined;
  return (
    <Canvas
      key={quality}
      shadows={low ? false : { type: quality === 'high' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap }}
      frameloop="demand"
      dpr={low ? 1 : [1, 2]}
      gl={{ preserveDrawingBuffer: true, antialias: true, alpha: true }}
      camera={{ position: isMobile() ? [-5.2, 10.5, d.D + 7.5] : [-3.6, 7.2, d.D + 4.8], fov: 40, near: 0.05, far: 100 }}
      style={{ touchAction: 'none' }}
      data-testid="scene-canvas"
      onPointerMissed={() => useAppStore.getState().select(null)}
    >
      <SceneLights shadowSize={shadowSize} />
      <Environment resolution={128} frames={1}>
        <Lightformer form="rect" intensity={1.1} color="#fff1e0" position={[0, 5, 0]} rotation-x={Math.PI / 2} scale={[10, 10, 1]} />
        <Lightformer form="rect" intensity={0.7} color="#dfe9f5" position={[0, 2, 8]} scale={[8, 3, 1]} />
        <Lightformer form="rect" intensity={0.35} color="#ffffff" position={[-6, 2, 0]} rotation-y={Math.PI / 2} scale={[8, 3, 1]} />
      </Environment>
      <House />
      <OrbitControls makeDefault target={[d.W / 2, 1.0, d.D / 2]} maxPolarAngle={Math.PI / 2.05} minDistance={1.5} maxDistance={22} enableDamping={false} />
      <CameraRig />
      <DragManager />
    </Canvas>
  );
}
