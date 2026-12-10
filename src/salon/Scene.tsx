// 미용실 3D 장면: 매장(유리 파사드·간판 띠·벽·천장) + 거리 + 조명(주간/야간) + 카메라 + 물건 드래그
import { Edges, Environment, Lightformer, OrbitControls } from '@react-three/drei';
import { Canvas, events, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { memo, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { getFloorTexture } from '../scene/materials';
import { mountOf, type Item, type Shop, type Wall } from './data';
import { ItemModel } from './models';
import { baseY, checks, FASCIA_EXTRA, glassTop, T, wallOf } from './place';
import { beginDrag, dragTo, endDrag, useSalon, type CameraPreset } from './store';
import { presentView, tourSteps } from './packages';
import { appearAt, useFly, usePresent } from './present';
import { WalkControls } from './walk';
import { moodItem, moodOf, moodShop } from './mood';

const useMood = () => moodOf(useSalon((s) => s.project.mood));

const isMobile = () => typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches;
const ACCENT = '#E8002D';
const WARN = '#f59e0b';

// ── 컷어웨이: 카메라 쪽 벽(과 그 벽에 붙은 물건)을 숨긴다 ──
const cutTargets = new Map<THREE.Object3D, Wall | 'ceiling'>();
function useCut(kind: Wall | 'ceiling' | null) {
  const ref = useRef<THREE.Group>(null);
  useEffect(() => {
    const o = ref.current;
    if (!o || !kind) return;
    cutTargets.set(o, kind);
    return () => void cutTargets.delete(o);
  }, [kind]);
  return ref;
}

function Cutaway({ shop }: { shop: Shop }) {
  useFrame(({ camera }) => {
    const p = camera.position;
    const cut = { left: p.x < -0.3, right: p.x > shop.w + 0.3, back: p.z > shop.d + 0.3, front: false, ceiling: p.y > shop.h - 0.05 };
    for (const [o, k] of cutTargets) o.visible = !cut[k];
  }, -1);
  return null;
}

/** 숨겨진(컷어웨이) 물건은 클릭되지 않게 */
function isShown(o: THREE.Object3D | null): boolean {
  for (let p = o; p; p = p.parent) if (!p.visible) return false;
  return true;
}
/** 벽·간판 띠: 뒤에 있는 물건이 벽을 뚫고 잡히지 않게 막는다(누르면 선택 해제) */
const block = (e: ThreeEvent<PointerEvent>) => {
  e.stopPropagation();
  const s = useSalon.getState();
  if (s.dragging) return;
  s.select(null);
  if (s.panel === 'item') s.setPanel(null);
};

// ── 매장 껍데기 ──
function Floor({ shop }: { shop: Shop }) {
  const tex = useMemo(() => {
    const f = getFloorTexture(shop.floor);
    const t = f.get().clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(shop.w / f.unit[0], shop.d / f.unit[1]);
    t.needsUpdate = true;
    return t;
  }, [shop.floor, shop.w, shop.d]);
  return (
    <mesh position={[shop.w / 2, 0, shop.d / 2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[shop.w, shop.d]} />
      <meshStandardMaterial map={tex} roughness={0.55} />
    </mesh>
  );
}

function WallBox({ wall, pos, size, color }: { wall: Wall; pos: [number, number, number]; size: [number, number, number]; color: string }) {
  const ref = useCut(wall);
  return (
    <group ref={ref}>
      <mesh position={pos} castShadow receiveShadow onPointerDown={block}>
        <boxGeometry args={size} />
        <meshStandardMaterial color={color} roughness={0.9} />
      </mesh>
    </group>
  );
}

function Walls({ shop }: { shop: Shop }) {
  const mood = useMood();
  const { w: W, d: D, h: H } = shop;
  const col = (wall: Wall) => (shop.accent?.wall === wall ? shop.accent.color : shop.walls);
  return (
    <>
      <WallBox wall="left" pos={[-T / 2, H / 2, D / 2 - T / 2]} size={[T, H, D + T]} color={col('left')} />
      <WallBox wall="right" pos={[W + T / 2, H / 2, D / 2 - T / 2]} size={[T, H, D + T]} color={col('right')} />
      <WallBox wall="back" pos={[W / 2, H / 2, D + T / 2]} size={[W + 2 * T, H, T]} color={col('back')} />
      {/* 걸레받이 */}
      {(['left', 'right', 'back'] as Wall[]).map((w) => (
        <WallBox key={w} wall={w} color={mood.baseboard} pos={w === 'back' ? [W / 2, 0.04, D - 0.005] : [w === 'left' ? 0.005 : W - 0.005, 0.04, D / 2]} size={w === 'back' ? [W, 0.08, 0.01] : [0.01, 0.08, D]} />
      ))}
    </>
  );
}

function Ceiling({ shop }: { shop: Shop }) {
  const ref = useCut('ceiling');
  const { w: W, d: D, h: H } = shop;
  const lights = useMemo(() => {
    const nx = Math.max(2, Math.round(W / 1.6)), nz = Math.max(3, Math.round(D / 1.6));
    return Array.from({ length: nx * nz }, (_, i) => [((i % nx) + 0.5) * (W / nx), (Math.floor(i / nx) + 0.5) * (D / nz)] as const);
  }, [W, D]);
  return (
    <group ref={ref}>
      <mesh position={[W / 2, H, D / 2]} rotation={[Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[W, D]} />
        <meshStandardMaterial color={shop.ceiling} roughness={0.95} />
      </mesh>
      {lights.map(([x, z], i) => (
        <mesh key={i} position={[x, H - 0.002, z]} rotation={[Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.06, 20]} />
          <meshBasicMaterial color="#fffaf0" toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

/** 앞면: 통유리 + 문 + 위쪽 간판 띠 */
function Facade({ shop, night }: { shop: Shop; night: boolean }) {
  const { w: W, h: H } = shop;
  const gt = glassTop(shop);
  const top = H + FASCIA_EXTRA;
  const d0 = shop.doorX - shop.doorW / 2, d1 = shop.doorX + shop.doorW / 2;
  const frame = useMood().frame;
  const mullions = useMemo(() => {
    const xs = [0, d0, d1, W];
    // 큰 유리면은 1.5m 안쪽으로 나눈다
    const out: number[] = [];
    for (let i = 0; i < xs.length - 1; i++) {
      const a = xs[i], b = xs[i + 1];
      const n = Math.max(1, Math.round((b - a) / 1.5));
      for (let k = 0; k <= n; k++) out.push(a + ((b - a) * k) / n);
    }
    return [...new Set(out.map((v) => Math.round(v * 1000) / 1000))];
  }, [d0, d1, W]);
  const glass = <meshPhysicalMaterial color="#cfe3ea" transparent opacity={night ? 0.08 : 0.18} roughness={0.05} metalness={0} depthWrite={false} side={THREE.DoubleSide} />;
  return (
    <group>
      {/* 간판 띠 (외벽) */}
      <mesh position={[W / 2, (gt + top) / 2, -T / 2]} castShadow receiveShadow onPointerDown={block}>
        <boxGeometry args={[W + 2 * T, top - gt, T]} />
        <meshStandardMaterial color={shop.fascia} roughness={0.6} />
      </mesh>
      {/* 양옆 기둥 */}
      {[-T / 2, W + T / 2].map((x) => (
        <mesh key={x} position={[x, top / 2, -T / 2]} castShadow onPointerDown={block}>
          <boxGeometry args={[T, top, T]} />
          <meshStandardMaterial color={shop.fascia} roughness={0.6} />
        </mesh>
      ))}
      {/* 유리 */}
      {[
        [0, d0],
        [d1, W],
      ].map(([a, b]) => b - a > 0.01 && (
        <mesh key={a} position={[(a + b) / 2, gt / 2, -0.03]}>
          <boxGeometry args={[b - a, gt, 0.012]} />
          {glass}
        </mesh>
      ))}
      {/* 문: 유리문 + 손잡이 */}
      <mesh position={[shop.doorX, (gt - 0.3) / 2, -0.05]}>
        <boxGeometry args={[shop.doorW - 0.02, gt - 0.3, 0.012]} />
        {glass}
      </mesh>
      <mesh position={[shop.doorX, gt - 0.15, -0.03]}>
        <boxGeometry args={[shop.doorW, 0.3, 0.02]} />
        {glass}
      </mesh>
      <mesh position={[d1 - 0.12, 1.0, -0.08]}>
        <boxGeometry args={[0.02, 0.6, 0.02]} />
        <meshStandardMaterial color="#c9ccce" metalness={0.9} roughness={0.25} />
      </mesh>
      {/* 프레임 */}
      {mullions.map((x) => (
        <mesh key={x} position={[x, gt / 2, -0.03]} castShadow>
          <boxGeometry args={[0.05, gt, 0.06]} />
          <meshStandardMaterial color={frame} roughness={0.5} metalness={0.3} />
        </mesh>
      ))}
      {[0.025, gt - 0.025, gt - 0.32].map((y, i) => (
        <mesh key={i} position={[i === 2 ? shop.doorX : W / 2, y, -0.03]}>
          <boxGeometry args={[i === 2 ? shop.doorW : W, 0.05, 0.06]} />
          <meshStandardMaterial color={frame} roughness={0.5} metalness={0.3} />
        </mesh>
      ))}
      {/* 안쪽 앞벽 윗부분(유리 위) */}
      <mesh position={[W / 2, (gt + H) / 2, 0.005]}>
        <boxGeometry args={[W, H - gt, 0.01]} />
        <meshStandardMaterial color={shop.walls} roughness={0.9} />
      </mesh>
    </group>
  );
}

/** 거리: 보도 + 차도 + 양옆 이웃 가게 외벽 */
function Street({ shop, night }: { shop: Shop; night: boolean }) {
  const { w: W, h: H } = shop;
  const top = H + FASCIA_EXTRA;
  const st = useMood().street;
  const leftRef = useCut('left');
  const rightRef = useCut('right');
  const paver = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d')!;
    g.fillStyle = st.paver;
    g.fillRect(0, 0, 128, 128);
    g.strokeStyle = 'rgba(255,255,255,0.35)';
    g.lineWidth = 2;
    for (let i = 0; i <= 128; i += 32) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i, 128);
      g.moveTo(0, i);
      g.lineTo(128, i);
      g.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    t.repeat.set((W + 16) / 1.2, 3.2 / 1.2);
    return t;
  }, [W, st.paver]);
  return (
    <group>
      {/* 보도 */}
      <mesh position={[W / 2, -0.005, -T - 1.6]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[W + 16, 3.2]} />
        <meshStandardMaterial map={paver} roughness={0.95} />
      </mesh>
      <mesh position={[W / 2, -0.06, -T - 3.25]} receiveShadow>
        <boxGeometry args={[W + 16, 0.12, 0.15]} />
        <meshStandardMaterial color={st.curb} />
      </mesh>
      {/* 차도 */}
      <mesh position={[W / 2, -0.12, -T - 7.3]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[W + 16, 8]} />
        <meshStandardMaterial color={night ? '#3a3c42' : '#55575b'} roughness={1} />
      </mesh>
      <mesh position={[W / 2, -0.115, -T - 7.3]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[W + 16, 0.12]} />
        <meshStandardMaterial color="#e8d68a" roughness={1} />
      </mesh>
      {/* 바닥 아래·뒤 */}
      <mesh position={[W / 2, -0.02, shop.d / 2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[W + 16, shop.d + 2]} />
        <meshStandardMaterial color={st.ground} roughness={1} />
      </mesh>
      {/* 이웃 가게 */}
      <group ref={leftRef}>
        <Neighbor x0={-T - 3.4} x1={-T} top={top} color={st.neighbors[0]} glass={st.glass} night={night} />
      </group>
      <group ref={rightRef}>
        <Neighbor x0={W + T} x1={W + T + 3.4} top={top} color={st.neighbors[1]} glass={st.glass} night={night} />
      </group>
    </group>
  );
}

function Neighbor({ x0, x1, top, color, glass, night }: { x0: number; x1: number; top: number; color: string; glass: string; night: boolean }) {
  const w = x1 - x0, cx = (x0 + x1) / 2;
  return (
    <group>
      <mesh position={[cx, top / 2, 0.6 - T]} castShadow receiveShadow onPointerDown={block}>
        <boxGeometry args={[w, top, 1.2]} />
        <meshStandardMaterial color={color} roughness={0.9} />
      </mesh>
      <mesh position={[cx, 1.1, -T - 0.001]}>
        <planeGeometry args={[w - 0.6, 2.0]} />
        <meshStandardMaterial color={night ? '#1a1c20' : glass} roughness={0.1} metalness={0.4} />
      </mesh>
    </group>
  );
}

// ── 조명 ──
function Lights({ shop, night }: { shop: Shop; night: boolean }) {
  const { w: W, d: D, h: H } = shop;
  const mood = useMood();
  const sun = useRef<THREE.DirectionalLight>(null);
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    if (!sun.current) return;
    sun.current.target.position.set(W / 2, 0, D / 2);
    scene.add(sun.current.target);
  }, [W, D, scene]);
  const size = isMobile() ? 1024 : 2048;
  const r = Math.max(W, D) + 4;
  // 실내 천장등: 2×2 점광원 (그림자 없음)
  const ceil = [0.28, 0.72].flatMap((fx) => [0.3, 0.72].map((fz) => [W * fx, H - 0.25, D * fz] as const));
  return (
    <>
      <color attach="background" args={[night ? '#0e1322' : mood.sky]} />
      <hemisphereLight args={[night ? '#28324d' : mood.hemi[0], night ? '#0b0b0e' : mood.hemi[1], night ? 0.15 : mood.hemi[2]]} />
      <directionalLight
        ref={sun}
        position={[W / 2 + 4, 9, -7]}
        intensity={night ? 0 : 1.7}
        color={mood.sun}
        castShadow={!night}
        shadow-mapSize={[size, size]}
        shadow-camera-left={-r}
        shadow-camera-right={r}
        shadow-camera-top={r}
        shadow-camera-bottom={-r}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
      />
      {ceil.map((p, i) => (
        <pointLight key={i} position={p} intensity={night ? 2.0 : 1.4} distance={6} decay={1.6} color={mood.ceilLight} />
      ))}
    </>
  );
}

// ── 카메라 ──
export function cameraPose(p: CameraPreset, s: Shop, aspect: number): { pos: [number, number, number]; target: [number, number, number] } {
  const { w: W, d: D, h: H } = s;
  const k = aspect < 0.8 ? 1.35 : 1;
  switch (p) {
    case 'front': {
      // 세로 화면에서도 매장 앞면 폭이 다 들어오게
      const fit = (W / 2 + 0.5) / (Math.tan((21 * Math.PI) / 180) * aspect);
      return { pos: [W / 2, 1.7, -T - Math.max(4.2 + W * 0.55, fit)], target: [W / 2, 1.75, 0] };
    }
    case 'inside':
      return { pos: [W * 0.22, 1.6, 0.5], target: [W * 0.62, 1.2, D * 0.62] };
    case 'top':
      // 거리 쪽이 화면 아래
      return { pos: [W / 2, Math.max(W, D) * 1.55 * k + H, D / 2 - 0.01], target: [W / 2, 0, D / 2] };
    default:
      return { pos: [-W * 0.45 * k - 1.2, H + 3.2 * k + D * 0.15, -D * 0.38 * k - 1.6], target: [W / 2, 0.6, D * 0.5] };
  }
}

function CameraRig() {
  const cam = useSalon((s) => s.camera);
  const shop = useSalon((s) => s.project.shop);
  const controls = useThree((s) => s.controls) as OrbitControlsImpl | null;
  const camera = useThree((s) => s.camera);
  const invalidate = useThree((s) => s.invalidate);
  const size = useThree((s) => s.size);
  const aspectRef = useRef(size.width / Math.max(1, size.height));
  aspectRef.current = size.width / Math.max(1, size.height);
  const shopRef = useRef(shop);
  shopRef.current = shop;
  useEffect(() => {
    if (!controls || cam.preset === 'walk') return; // 걸어보기는 WalkControls가 맡는다
    flight.current = null;
    setFov(camera, 42);
    const { pos, target } = cameraPose(cam.preset, shopRef.current, aspectRef.current);
    camera.position.set(...pos);
    controls.target.set(...target);
    controls.update();
    invalidate();
  }, [cam, controls, camera, invalidate]);
  // 폰트·사진이 늦게 준비되면 한 번 다시 그린다
  useEffect(() => {
    const on = () => invalidate();
    window.addEventListener('salon:texture', on);
    return () => window.removeEventListener('salon:texture', on);
  }, [invalidate]);
  return null;
}

function setFov(camera: THREE.Camera, fov: number) {
  if (!(camera instanceof THREE.PerspectiveCamera) || camera.fov === fov) return;
  camera.fov = fov;
  camera.updateProjectionMatrix();
}

/** 지금 날고 있는 카메라 이동(다른 이동이 시작되면 끊긴다) */
const flight: { current: null | { t0: number; dur: number; fp: THREE.Vector3; ft: THREE.Vector3; tp: THREE.Vector3; tt: THREE.Vector3; f0: number; f1: number } } = { current: null };

/** 장면(Spot) 위치로 부드럽게 카메라 이동: 발표 모드·패키지 버튼 공용 */
function Flyer() {
  const req = useFly((s) => s.req);
  const controls = useThree((s) => s.controls) as OrbitControlsImpl | null;
  const camera = useThree((s) => s.camera);
  const invalidate = useThree((s) => s.invalidate);
  const size = useThree((s) => s.size);
  const shop = useSalon((s) => s.project.shop);
  useEffect(() => {
    if (!req || !controls || useSalon.getState().camera.preset === 'walk') return;
    const aspect = size.width / Math.max(1, size.height);
    let pos: [number, number, number], target: [number, number, number];
    if (req.view || !req.pos || !req.target) ({ pos, target } = cameraPose(req.view ?? 'overview', shop, aspect));
    else {
      pos = req.pos;
      target = req.target;
    }
    // 세로 화면(폰)에서는 매장 안 장면이 좁게 보이니 화각을 넓힌다
    const f1 = aspect < 0.9 && !req.view ? 66 : 42;
    const f0 = camera instanceof THREE.PerspectiveCamera ? camera.fov : 42;
    flight.current = { t0: performance.now(), dur: 1500, fp: camera.position.clone(), ft: controls.target.clone(), tp: new THREE.Vector3(...pos), tt: new THREE.Vector3(...target), f0, f1 };
    invalidate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [req, controls]);
  useFrame(() => {
    const a = flight.current;
    if (!a || !controls) return;
    // 날아가는 중에 걸어보기로 바꾸면 비행 취소
    if (useSalon.getState().camera.preset === 'walk') {
      flight.current = null;
      return;
    }
    const t = Math.min(1, (performance.now() - a.t0) / a.dur);
    const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    camera.position.lerpVectors(a.fp, a.tp, e);
    controls.target.lerpVectors(a.ft, a.tt, e);
    setFov(camera, Math.round(a.f0 + (a.f1 - a.f0) * e));
    controls.update();
    if (t < 1) invalidate();
    else flight.current = null;
  });
  return null;
}

/** 발표 모드: 장면이 바뀌면 그곳으로 날아가고, 끝나면 화각을 되돌린다 */
function TourRig() {
  const on = usePresent((s) => s.on);
  const i = usePresent((s) => s.i);
  const shop = useSalon((s) => s.project.shop);
  const camera = useThree((s) => s.camera);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    if (!on) return;
    useFly.getState().fly(tourSteps(shop)[i]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, i]);
  useEffect(() => {
    if (on) return;
    setFov(camera, 42);
    invalidate();
  }, [on, camera, invalidate]);
  return null;
}

/** 지금 화면에 그릴 매장(발표 모드면 공개된 패키지만) */
function useView(): { shop: Shop; items: Item[] } {
  const project = useSalon((s) => s.project);
  const on = usePresent((s) => s.on);
  const shown = usePresent((s) => s.shown);
  return useMemo(() => {
    if (!on) return { shop: project.shop, items: project.items };
    const rev = new Set(tourSteps(project.shop).slice(0, shown + 1).flatMap((st) => (st.pkg ? [st.pkg] : [])));
    return presentView(project, rev);
  }, [project, on, shown]);
}

// ── 물건 + 드래그 ──
const plane = new THREE.Plane();
const hit = new THREE.Vector3();
const ray = new THREE.Raycaster();

const ItemNode = memo(function ItemNode({ it, shop, night, selected, warn }: { it: Item; shop: Shop; night: boolean; selected: boolean; warn: boolean }) {
  const m = mountOf(it.kind);
  const ref = useCut(m === 'wall' ? wallOf(it.rot) : null);
  const { camera, gl, controls } = useThree() as unknown as { camera: THREE.Camera; gl: THREE.WebGLRenderer; controls: OrbitControlsImpl | null };
  const y = baseY(it, shop);
  const invalidate = useThree((s) => s.invalidate);
  // 새로 나타난 물건: 바닥(붙은 면)에서 '툭' 튀어나오는 효과
  const pop = useRef<THREE.Group>(null);
  useLayoutEffect(() => {
    if (appearAt.has(it.id) && pop.current) pop.current.scale.setScalar(0.0001);
  }, [it.id]);
  useFrame(() => {
    const t0 = appearAt.get(it.id);
    const g = pop.current;
    if (t0 === undefined || !g) return;
    const t = (performance.now() - t0) / 520;
    if (t >= 1) {
      g.scale.setScalar(1);
      appearAt.delete(it.id);
    } else if (t <= 0) g.scale.setScalar(0.0001);
    else {
      const c = 1.70158; // easeOutBack: 살짝 커졌다 제자리
      const k = 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
      g.scale.set(Math.max(0.0001, Math.min(1, t * 2.2)), Math.max(0.0001, k), Math.max(0.0001, Math.min(1, t * 2.2)));
    }
    invalidate();
  });

  const onDown = (e: ThreeEvent<PointerEvent>) => {
    if (e.button !== 0 || usePresent.getState().on) return;
    // 걸어보기 중엔 바닥 표시(존)는 그냥 바닥처럼 — 더블클릭 이동을 막지 않게
    if (useSalon.getState().camera.preset === 'walk' && it.kind === 'zone') return;
    // 컷어웨이로 숨은 물건은 건너뛰고 그 뒤 물건이 잡히게
    if (!isShown(e.eventObject)) return;
    e.stopPropagation();
    const st = useSalon.getState();
    const walking = st.camera.preset === 'walk';
    st.select(it.id);
    // 걸어보기: 폰에선 시트가 화면을 가리지 않게 선택만, 바닥 물건은 끌지 않음(드래그 = 둘러보기)
    if (!(walking && isMobile())) st.setPanel('item');
    if (walking && m !== 'wall') return;
    if (!beginDrag(it.id)) return;
    if (controls) controls.enabled = false;
    // 끌 평면: 벽 물건 = 그 벽 면(좌우·위아래), 외관 = 앞벽 면(좌우·위아래), 바닥 = 바닥, 천장 = 천장 높이 수평면
    const wall = m === 'wall' ? wallOf(it.rot) : null;
    if (wall === 'left') plane.set(new THREE.Vector3(1, 0, 0), -it.x);
    else if (wall === 'right') plane.set(new THREE.Vector3(1, 0, 0), -it.x);
    else if (wall === 'front' || wall === 'back') plane.set(new THREE.Vector3(0, 0, 1), -it.z);
    else if (m === 'facade') plane.set(new THREE.Vector3(0, 0, 1), -it.z);
    else plane.set(new THREE.Vector3(0, 1, 0), -(m === 'floor' ? 0 : y + it.size.h / 2));
    const vertical = !!wall || m === 'facade';
    const start = e.ray.intersectPlane(plane, new THREE.Vector3());
    const off = start ? { x: start.x - it.x, z: start.z - it.z, y: start.y - y } : { x: 0, z: 0, y: 0 };
    const rect = gl.domElement.getBoundingClientRect();
    const reach = Math.max(shop.w, shop.d) * 3;
    const move = (ev: PointerEvent) => {
      const ndc = new THREE.Vector2(((ev.clientX - rect.left) / rect.width) * 2 - 1, -((ev.clientY - rect.top) / rect.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      if (!ray.ray.intersectPlane(plane, hit)) return;
      // 평면을 거의 옆에서 보면 점이 멀리 튄다 → 무시
      if (hit.distanceTo(camera.position) > reach) return;
      if (vertical) dragTo(it.id, hit.x - off.x, hit.z - off.z, hit.y - off.y);
      else dragTo(it.id, hit.x - off.x, hit.z - off.z);
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      endDrag(it.id);
      if (controls) controls.enabled = useSalon.getState().camera.preset !== 'walk';
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };

  const { w, d, h } = it.size;
  return (
    <group ref={ref} position={[it.x, y, it.z]} rotation={[0, (it.rot * Math.PI) / 180, 0]} onPointerDown={onDown} userData={{ itemId: it.id }}>
      <group ref={pop}>
        <ItemModel it={it} night={night} />
      </group>
      {(selected || warn) && (
        <mesh position={[0, h / 2, 0]} raycast={() => null}>
          <boxGeometry args={[w + 0.04, Math.max(h, 0.02) + 0.04, d + 0.04]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          <Edges color={selected ? ACCENT : WARN} lineWidth={2} />
        </mesh>
      )}
    </group>
  );
});

function Items({ items, shop }: { items: Item[]; shop: Shop }) {
  const invalidate = useThree((s) => s.invalidate);
  // 처음 그린 뒤 새로 생긴 물건은 차례로 튀어나오게(패키지 세팅·발표 모드·추가·되돌리기)
  const known = useRef<Set<string> | null>(null);
  useMemo(() => {
    const ids = new Set(items.map((i) => i.id));
    if (known.current) {
      const now = performance.now();
      let k = 0;
      for (const it of items) if (!known.current.has(it.id) && !appearAt.has(it.id)) appearAt.set(it.id, now + Math.min(1400, k++ * 110));
    }
    known.current = ids;
  }, [items]);
  useEffect(() => invalidate(), [items, invalidate]);
  const night = useSalon((s) => s.project.night);
  const selectedId = useSalon((s) => s.selectedId);
  const presenting = usePresent((s) => s.on);
  const issues = useMemo(() => checks(items, shop), [items, shop]);
  const { camera, size } = useThree();
  // 테스트용: 물건의 화면 좌표
  useEffect(() => {
    (window as unknown as { __salon: unknown }).__salon = {
      itemScreen: (id: string) => {
        const it = useSalon.getState().project.items.find((i) => i.id === id);
        if (!it) return null;
        const s = useSalon.getState().project.shop;
        const v = new THREE.Vector3(it.x, baseY(it, s) + it.size.h / 2, it.z).project(camera);
        const rect = document.querySelector('[data-testid="salon-canvas"] canvas')!.getBoundingClientRect();
        return { x: rect.left + ((v.x + 1) / 2) * rect.width, y: rect.top + ((1 - v.y) / 2) * rect.height };
      },
    };
  }, [camera, size]);
  return (
    <>
      {items.map((it) => (
        <ItemNode key={it.id} it={it} shop={shop} night={night} selected={it.id === selectedId} warn={!presenting && issues.has(it.id)} />
      ))}
    </>
  );
}

export function SalonScene() {
  const view = useView();
  const mood = useMood();
  const shop = useMemo(() => moodShop(view.shop, mood), [view.shop, mood]);
  const items = useMemo(() => view.items.map((it) => moodItem(it, mood)), [view.items, mood]);
  const walk = useSalon((s) => s.camera.preset === 'walk');
  const night = useSalon((s) => s.project.night);
  const init = useMemo(() => cameraPose('overview', useSalon.getState().project.shop, isMobile() ? 0.55 : 1.4), []);
  return (
    <Canvas
      shadows={{ type: THREE.PCFShadowMap }}
      frameloop="demand"
      dpr={[1, 1.5]}
      gl={{ preserveDrawingBuffer: true, antialias: true }}
      camera={{ position: init.pos, fov: 42, near: 0.05, far: 200 }}
      style={{ touchAction: 'none' }}
      data-testid="salon-canvas"
      events={(store) => ({ ...events(store), filter: (items) => items.filter((i) => isShown(i.object)) })}
      onPointerMissed={() => {
        const s = useSalon.getState();
        s.select(null);
        if (s.panel === 'item') s.setPanel(null);
      }}
    >
      <Lights shop={shop} night={night} />
      <Environment key={mood.id} resolution={128} frames={1} environmentIntensity={night ? 0.12 : 0.8}>
        <Lightformer form="rect" intensity={1.1} color={mood.env[0]} position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[12, 12, 1]} />
        <Lightformer form="rect" intensity={0.7} color={mood.env[1]} position={[0, 2, -10]} scale={[10, 3, 1]} />
        <Lightformer form="rect" intensity={0.35} color={mood.env[2]} position={[-8, 2, 0]} rotation-y={Math.PI / 2} scale={[10, 3, 1]} />
      </Environment>
      <Floor shop={shop} />
      <Walls shop={shop} />
      <Ceiling shop={shop} />
      <Facade shop={shop} night={night} />
      <Street shop={shop} night={night} />
      <Items items={items} shop={shop} />
      <Cutaway shop={shop} />
      <OrbitControls makeDefault enabled={!walk} target={init.target} maxPolarAngle={Math.PI / 2.02} minDistance={0.8} maxDistance={40} enableDamping={false} />
      <CameraRig />
      <Flyer />
      <TourRig />
      {walk && <WalkControls shop={shop} />}
    </Canvas>
  );
}
