// 3D 캔버스: 조명, 환경광(코드 생성), 카메라 조작
import { Environment, Lightformer, OrbitControls } from '@react-three/drei';
import { Canvas, useThree } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { deriveFloorplan } from '../lib/floorplanGeometry';
import { useAppStore } from '../store/useAppStore';
import { House } from './House';
import { DragManager } from './Furniture';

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

function Lights() {
  const fp = useAppStore((s) => s.floorplan);
  const d = useMemo(() => deriveFloorplan(fp), [fp]);
  const mapSize = isMobile() ? 1024 : 2048;
  return (
    <>
      <hemisphereLight args={['#fff8ef', '#b8ad9f', 0.35]} />
      {/* 창 쪽(안쪽 벽)에서 들어오는 낮 햇빛 */}
      <directionalLight
        position={[d.W / 2 + 4, 9, d.D + 6]}
        intensity={2.6}
        color="#ffeedd"
        castShadow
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
      {/* 실내 따뜻한 보조광 */}
      <pointLight position={[d.W / 2, d.loftFloorY + 0.8, d.D * 0.7]} intensity={2.5} distance={8} color="#ffe6c4" />
      <pointLight position={[d.W / 2, fp.heights.underLoftCeiling - 0.2, d.loftZ1 / 2]} intensity={1.2} distance={4} color="#ffe6c4" />
    </>
  );
}

export function Scene() {
  const fp = useAppStore((s) => s.floorplan);
  const d = useMemo(() => deriveFloorplan(fp), [fp]);
  return (
    <Canvas
      shadows
      frameloop="demand"
      dpr={[1, 2]}
      gl={{ preserveDrawingBuffer: true, antialias: true, alpha: true }}
      camera={{ position: isMobile() ? [-5.2, 10.5, d.D + 7.5] : [-3.6, 7.2, d.D + 4.8], fov: 40, near: 0.05, far: 100 }}
      style={{ touchAction: 'none' }}
      data-testid="scene-canvas"
      onPointerMissed={() => useAppStore.getState().select(null)}
    >
      <Lights />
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
