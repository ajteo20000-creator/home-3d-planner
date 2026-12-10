// 걸어보기(1인칭): 드래그 = 둘러보기, 더블클릭 = 그 자리로 이동(거리뷰처럼), 벽 클릭 = 고른 물건 붙이기
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { makeItem, type Shop, type Wall } from './data';
import { placeOnWall } from './place';
import { useWalk } from './present';
import { useSalon } from './store';

export const EYE = 1.6; // 눈높이(m)
const MARGIN = 0.35; // 벽에서 떨어질 거리

/** 실내에서 본 시선이 처음 닿는 벽 */
export function wallHit(ray: THREE.Ray, s: Shop): { wall: Wall; along: number; y: number; point: THREE.Vector3 } | null {
  const walls: [Wall, 'x' | 'z', number][] = [
    ['left', 'x', 0],
    ['right', 'x', s.w],
    ['front', 'z', 0],
    ['back', 'z', s.d],
  ];
  let best: { wall: Wall; along: number; y: number; point: THREE.Vector3; t: number } | null = null;
  for (const [wall, axis, v] of walls) {
    const dv = ray.direction[axis];
    if (Math.abs(dv) < 1e-6) continue;
    const t = (v - ray.origin[axis]) / dv;
    if (t <= 0.05 || (best && t >= best.t)) continue;
    const p = ray.at(t, new THREE.Vector3());
    if (p.y < 0 || p.y > s.h) continue;
    if (axis === 'x' ? p.z < -0.01 || p.z > s.d + 0.01 : p.x < -0.01 || p.x > s.w + 0.01) continue;
    best = { wall, along: axis === 'x' ? p.z : p.x, y: p.y, point: p, t };
  }
  return best;
}

const clampIn = (v: number, max: number) => Math.min(max - MARGIN, Math.max(MARGIN, v));

/** 화면 버튼(앞으로·돌기)에서 부르는 조작 */
export const walkApi: { step: (forward: number, side?: number) => void; turn: (deg: number) => void } = { step: () => {}, turn: () => {} };

export function WalkControls({ shop }: { shop: Shop }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const gl = useThree((s) => s.gl);
  const size = useThree((s) => s.size);
  const invalidate = useThree((s) => s.invalidate);
  const ring = useRef<THREE.Mesh>(null);
  const st = useRef({ yaw: Math.PI, pitch: -0.06, anim: null as null | { t0: number; from: THREE.Vector3; to: THREE.Vector3 } });
  const shopRef = useRef(shop);
  shopRef.current = shop;

  // 들어가기: 입구 안쪽에 서서 매장 안을 본다
  useEffect(() => {
    const s = shopRef.current;
    camera.rotation.order = 'YXZ';
    camera.position.set(s.w / 2, EYE, Math.min(1.0, s.d / 2));
    st.current.yaw = Math.PI;
    st.current.pitch = -0.06;
    camera.rotation.set(st.current.pitch, st.current.yaw, 0);
    camera.fov = size.width / Math.max(1, size.height) < 0.9 ? 78 : 64;
    camera.updateProjectionMatrix();
    invalidate();
    return () => {
      camera.rotation.order = 'XYZ';
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const el = gl.domElement;
    const ray = new THREE.Raycaster();
    const look = () => {
      camera.rotation.set(st.current.pitch, st.current.yaw, 0);
      invalidate();
    };
    const rayAt = (cx: number, cy: number) => {
      const r = el.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), camera);
      return ray.ray;
    };
    const floorAt = (r: THREE.Ray) => {
      const s = shopRef.current;
      if (r.direction.y > -0.02) return null;
      const p = r.at(-r.origin.y / r.direction.y, new THREE.Vector3());
      return p.x > 0 && p.x < s.w && p.z > 0 && p.z < s.d ? p : null;
    };
    const flyTo = (x: number, z: number) => {
      const s = shopRef.current;
      st.current.anim = { t0: performance.now(), from: camera.position.clone(), to: new THREE.Vector3(clampIn(x, s.w), EYE, clampIn(z, s.d)) };
      invalidate();
    };
    // 거리뷰처럼: 바닥을 누르면 그 자리, 벽을 누르면 벽 앞까지
    const goTo = (cx: number, cy: number) => {
      const r = rayAt(cx, cy);
      const f = floorAt(r);
      if (f) return flyTo(f.x, f.z);
      const w = wallHit(r, shopRef.current);
      if (!w) return;
      const dir = new THREE.Vector3(r.direction.x, 0, r.direction.z).normalize();
      flyTo(w.point.x - dir.x * 0.7, w.point.z - dir.z * 0.7);
    };
    walkApi.step = (forward, side = 0) => {
      const y = st.current.yaw;
      const fx = -Math.sin(y), fz = -Math.cos(y);
      const base = st.current.anim?.to ?? camera.position;
      flyTo(base.x + fx * forward - fz * side, base.z + fz * forward + fx * side);
    };
    walkApi.turn = (deg) => {
      st.current.yaw += (deg * Math.PI) / 180;
      look();
    };
    const place = (cx: number, cy: number) => {
      const pl = useWalk.getState().placing;
      const s = shopRef.current;
      const w = pl && wallHit(rayAt(cx, cy), s);
      if (!pl || !w) return;
      let it = makeItem(pl.kind, { ...(pl.image ? { image: pl.image } : {}), ...(pl.size ? { size: pl.size } : {}), ...(pl.name ? { name: pl.name } : {}) });
      it = placeOnWall(it, w.wall, w.along, w.y - it.size.h / 2, s, false);
      const store = useSalon.getState();
      store.addItem(it);
      store.setPanel('item');
      useWalk.getState().setPlacing(null);
    };

    let down: null | { x: number; y: number; id: number; moved: boolean } = null;
    let lastTap = { t: 0, x: 0, y: 0 };
    const onDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      down = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: false };
    };
    const onMove = (e: PointerEvent) => {
      if (down && e.pointerId === down.id) {
        const dx = e.clientX - down.x, dy = e.clientY - down.y;
        if (!down.moved && Math.hypot(dx, dy) < 4) return;
        down.moved = true;
        if (useSalon.getState().dragging) return; // 물건을 끌고 있으면 시선은 그대로
        const k = (camera.fov / 64) * 0.0042;
        st.current.yaw += dx * k;
        st.current.pitch = Math.max(-1.25, Math.min(1.25, st.current.pitch + dy * k));
        down.x = e.clientX;
        down.y = e.clientY;
        look();
        return;
      }
      // 마우스 아래 바닥에 동그란 발자국 표시
      if (e.pointerType !== 'mouse' || !ring.current) return;
      const f = useWalk.getState().placing ? null : floorAt(rayAt(e.clientX, e.clientY));
      ring.current.visible = !!f;
      if (f) ring.current.position.set(f.x, 0.012, f.z);
      invalidate();
    };
    const onUp = (e: PointerEvent) => {
      if (!down || e.pointerId !== down.id) return;
      const tap = !down.moved;
      down = null;
      if (!tap) return;
      if (useWalk.getState().placing) return place(e.clientX, e.clientY);
      // 두 번 톡톡(더블클릭) → 그 자리로
      const now = performance.now();
      if (now - lastTap.t < 350 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 30) {
        lastTap.t = 0;
        goTo(e.clientX, e.clientY);
      } else lastTap = { t: now, x: e.clientX, y: e.clientY };
    };
    const onLeave = () => {
      if (ring.current) ring.current.visible = false;
      invalidate();
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      camera.fov = Math.max(32, Math.min(88, camera.fov + e.deltaY * 0.03));
      camera.updateProjectionMatrix();
      invalidate();
    };
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      const k = e.key.toLowerCase();
      if (k === 'escape') useWalk.getState().setPlacing(null);
      else if (k === 'arrowup' || k === 'w') walkApi.step(0.7);
      else if (k === 'arrowdown' || k === 's') walkApi.step(-0.7);
      else if (k === 'a') walkApi.step(0, -0.6);
      else if (k === 'd') walkApi.step(0, 0.6);
      else if (k === 'arrowleft' || k === 'q') walkApi.turn(20);
      else if (k === 'arrowright' || k === 'e') walkApi.turn(-20);
      else return;
      e.preventDefault();
    };
    el.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    el.addEventListener('pointerleave', onLeave);
    el.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKey);
    return () => {
      el.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointerleave', onLeave);
      el.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKey);
      walkApi.step = () => {};
      walkApi.turn = () => {};
    };
  }, [gl, camera, invalidate]);

  useFrame(() => {
    const a = st.current.anim;
    if (!a) return;
    const t = Math.min(1, (performance.now() - a.t0) / 650);
    const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    camera.position.lerpVectors(a.from, a.to, e);
    if (t < 1) invalidate();
    else st.current.anim = null;
  });

  return (
    <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} visible={false} raycast={() => null} renderOrder={5}>
      <ringGeometry args={[0.17, 0.23, 40]} />
      <meshBasicMaterial color="#ffffff" transparent opacity={0.85} depthWrite={false} />
    </mesh>
  );
}
