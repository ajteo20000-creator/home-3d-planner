// 파라메트릭 가구 모델 — 박스·라운드박스·실린더 조합. 로컬 좌표: 가운데 정렬, 바닥 y=0, 정면 = +z
import { RoundedBox } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { useMemo, type ReactNode } from 'react';
import * as THREE from 'three';
import type { PlacedItem } from '../../data/design';
import { LIGHT_POWER } from '../Lights';

interface P {
  w: number;
  d: number;
  h: number;
  c: Record<string, string>;
  it: PlacedItem;
  /** 조명 가구: 켜짐 여부와 빛 색 */
  on?: boolean;
  light?: string;
}

/** 켜진 갓: 은은하게 빛나는 재질 */
const glow = (color: string, on?: boolean, light?: string, intensity = 0.9) => (
  <meshStandardMaterial color={color} roughness={0.9} emissive={on ? light ?? '#ffe2b8' : '#000000'} emissiveIntensity={on ? intensity : 0} />
);

const mat = (color: string, roughness = 0.75, metalness = 0) => <meshStandardMaterial color={color} roughness={roughness} metalness={metalness} />;

/** 가운데 기준 박스: (cx, y0~y1, cz) */
function B({ cx = 0, cz = 0, w, d, y0, y1, color, r = 0.8, m = 0 }: { cx?: number; cz?: number; w: number; d: number; y0: number; y1: number; color: string; r?: number; m?: number }) {
  return (
    <mesh position={[cx, (y0 + y1) / 2, cz]} castShadow receiveShadow>
      <boxGeometry args={[Math.max(w, 0.001), Math.max(y1 - y0, 0.001), Math.max(d, 0.001)]} />
      {mat(color, r, m)}
    </mesh>
  );
}

function RB({ cx = 0, cz = 0, cy, w, d, h, radius, color, r = 0.9 }: { cx?: number; cz?: number; cy: number; w: number; d: number; h: number; radius: number; color: string; r?: number }) {
  const rad = Math.max(0.002, Math.min(radius, w / 2 - 0.001, d / 2 - 0.001, h / 2 - 0.001));
  return (
    <RoundedBox args={[w, h, d]} radius={rad} smoothness={3} position={[cx, cy, cz]} castShadow receiveShadow>
      {mat(color, r)}
    </RoundedBox>
  );
}

function Cyl({ x = 0, z = 0, y0, y1, rt, rb, color, r = 0.6, m = 0, seg = 24 }: { x?: number; z?: number; y0: number; y1: number; rt: number; rb?: number; color: string; r?: number; m?: number; seg?: number }) {
  return (
    <mesh position={[x, (y0 + y1) / 2, z]} castShadow receiveShadow>
      <cylinderGeometry args={[rt, rb ?? rt, Math.max(y1 - y0, 0.001), seg]} />
      {mat(color, r, m)}
    </mesh>
  );
}

/** 네 모서리 다리 */
function Legs({ w, d, h, inset = 0.04, t = 0.035, color, round = false }: { w: number; d: number; h: number; inset?: number; t?: number; color: string; round?: boolean }) {
  const xs = [-w / 2 + inset, w / 2 - inset];
  const zs = [-d / 2 + inset, d / 2 - inset];
  return (
    <>
      {xs.flatMap((x) =>
        zs.map((z) => (round ? <Cyl key={`${x}${z}`} x={x} z={z} y0={0} y1={h} rt={t / 2} color={color} /> : <B key={`${x}${z}`} cx={x} cz={z} w={t} d={t} y0={0} y1={h} color={color} />)),
      )}
    </>
  );
}

function Bed({ w, d, h, c, it }: P) {
  const frame = it.options?.frame ?? 'none';
  const topper = it.options?.topper ? 0.08 : 0;
  const fh = frame === 'normal' ? 0.35 : frame === 'low' ? 0.1 : 0;
  const mh = Math.max(0.05, h - fh - topper);
  const pw = Math.min(0.55, (w - 0.1) / (w > 1.3 ? 2 : 1));
  const pillows = w > 1.3 ? [-w / 4, w / 4] : [0];
  return (
    <group>
      {fh > 0 && (
        <>
          <B w={w + 0.04} d={d + 0.04} y0={fh * 0.25} y1={fh} color={c.body} r={0.6} />
          <Legs w={w} d={d} h={fh * 0.25} color={c.body} inset={0.06} t={0.05} />
          {frame === 'normal' && <B cz={-d / 2 - 0.02} w={w + 0.04} d={0.05} y0={fh} y1={fh + 0.55} color={c.body} r={0.6} />}
        </>
      )}
      <RB cy={fh + mh / 2} w={w} d={d} h={mh} radius={0.04} color="#fbfaf8" />
      {topper > 0 && <RB cy={fh + mh + topper / 2} w={w - 0.02} d={d - 0.02} h={topper} radius={0.03} color="#f1ede6" />}
      {/* 이불 */}
      <RB cz={d * 0.12} cy={h + 0.02} w={w + 0.02} d={d * 0.66} h={0.06} radius={0.025} color={c.fabric} />
      {pillows.map((x) => (
        <RB key={x} cx={x} cz={-d / 2 + 0.2} cy={h + 0.05} w={pw} d={0.32} h={0.11} radius={0.05} color="#ffffff" />
      ))}
    </group>
  );
}

function Sofa({ w, d, h, c }: P) {
  const legH = 0.1;
  const seatH = Math.min(0.44, h * 0.55);
  const arm = Math.min(0.18, w * 0.12);
  const backD = Math.min(0.2, d * 0.24);
  const seats = Math.max(1, Math.round((w - 2 * arm) / 0.6));
  const sw = (w - 2 * arm) / seats;
  return (
    <group>
      <Legs w={w} d={d} h={legH} color={c.body} inset={0.06} t={0.03} round />
      <RB cy={legH + (seatH - legH - 0.12) / 2} w={w} d={d} h={seatH - legH - 0.12} radius={0.03} color={c.fabric} />
      {Array.from({ length: seats }, (_, i) => (
        <RB key={i} cx={-w / 2 + arm + sw * (i + 0.5)} cz={backD / 2} cy={seatH - 0.06} w={sw - 0.012} d={d - backD - 0.02} h={0.13} radius={0.04} color={c.fabric} />
      ))}
      <RB cz={-d / 2 + backD / 2} cy={(seatH - 0.12 + h) / 2} w={w - 2 * arm} d={backD} h={h - seatH + 0.12} radius={0.05} color={c.fabric} />
      {[-1, 1].map((sgn) => (
        <RB key={sgn} cx={sgn * (w / 2 - arm / 2)} cy={(legH + seatH + 0.16) / 2} w={arm} d={d} h={seatH + 0.16 - legH} radius={0.05} color={c.fabric} />
      ))}
    </group>
  );
}

function Beanbag({ w, d, h, c }: P) {
  return (
    <mesh position={[0, h * 0.45, 0]} scale={[w / 2, h * 0.5, d / 2]} castShadow receiveShadow>
      <sphereGeometry args={[1, 32, 20]} />
      {mat(c.fabric, 0.95)}
    </mesh>
  );
}

function Cushion({ w, d, h, c }: P) {
  return <RB cy={h / 2} w={w} d={d} h={h} radius={Math.min(0.04, h / 2)} color={c.fabric} />;
}

function Table({ w, d, h, c }: P) {
  const t = Math.min(0.03, h * 0.1);
  const leg = c.metal ?? c.body;
  return (
    <group>
      <B w={w} d={d} y0={h - t} y1={h} color={c.body} r={0.55} />
      <Legs w={w} d={d} h={h - t} color={leg} inset={0.05} t={0.04} round={!!c.metal} />
    </group>
  );
}

function TableRound({ w, d, h, c }: P) {
  const r = Math.min(w, d) / 2;
  return (
    <group>
      <Cyl y0={h - 0.03} y1={h} rt={r} color={c.body} r={0.5} seg={40} />
      <Cyl y0={0.02} y1={h - 0.03} rt={0.03} color={c.body} />
      <Cyl y0={0} y1={0.02} rt={r * 0.55} color={c.body} seg={32} />
    </group>
  );
}

function Desk({ w, d, h, c }: P) {
  return (
    <group>
      <B w={w} d={d} y0={h - 0.025} y1={h} color={c.body} r={0.55} />
      {[-1, 1].map((s) => (
        <group key={s}>
          <B cx={s * (w / 2 - 0.05)} w={0.04} d={d - 0.08} y0={0} y1={0.03} color={c.metal} r={0.4} m={0.5} />
          <B cx={s * (w / 2 - 0.05)} w={0.04} d={0.04} y0={0.03} y1={h - 0.025} color={c.metal} r={0.4} m={0.5} />
        </group>
      ))}
      <B cz={-d / 2 + 0.06} w={w - 0.14} d={0.02} y0={h - 0.15} y1={h - 0.03} color={c.metal} r={0.4} m={0.5} />
    </group>
  );
}

function OfficeChair({ w, d, h, c }: P) {
  const seatY = Math.min(0.48, h * 0.45);
  return (
    <group>
      {[0, 1, 2, 3, 4].map((i) => {
        const a = (i / 5) * Math.PI * 2;
        return (
          <mesh key={i} position={[Math.cos(a) * w * 0.22, 0.05, Math.sin(a) * d * 0.22]} rotation={[0, -a, 0]} castShadow>
            <boxGeometry args={[w * 0.44, 0.03, 0.04]} />
            {mat(c.metal, 0.4, 0.5)}
          </mesh>
        );
      })}
      <Cyl y0={0.06} y1={seatY - 0.05} rt={0.025} color={c.metal} m={0.6} r={0.3} />
      <RB cy={seatY} w={w * 0.82} d={d * 0.78} h={0.08} radius={0.03} color={c.fabric} />
      <RB cz={-d * 0.36} cy={(seatY + h) / 2 + 0.03} w={w * 0.75} d={0.07} h={h - seatY - 0.04} radius={0.03} color={c.fabric} />
      {[-1, 1].map((s) => (
        <B key={s} cx={s * w * 0.42} cz={0} w={0.04} d={d * 0.45} y0={seatY + 0.18} y1={seatY + 0.21} color={c.metal} r={0.5} />
      ))}
    </group>
  );
}

function Chair({ w, d, h, c }: P) {
  const seatY = 0.45;
  return (
    <group>
      <Legs w={w} d={d} h={seatY - 0.03} color={c.body} inset={0.03} t={0.03} />
      <B w={w} d={d} y0={seatY - 0.03} y1={seatY} color={c.body} r={0.6} />
      <B cz={-d / 2 + 0.015} w={w} d={0.03} y0={seatY} y1={h} color={c.body} r={0.6} />
    </group>
  );
}

function Stool({ w, h, c }: P) {
  const r = w / 2;
  return (
    <group>
      <Cyl y0={h - 0.04} y1={h} rt={r} color={c.body} seg={32} />
      {[0, 1, 2, 3].map((i) => {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        return <Cyl key={i} x={Math.cos(a) * r * 0.7} z={Math.sin(a) * r * 0.7} y0={0} y1={h - 0.04} rt={0.013} color={c.body} />;
      })}
    </group>
  );
}

function Chest({ w, d, h, c }: P) {
  const base = 0.06;
  const n = Math.max(1, Math.round((h - base) / 0.22));
  const dh = (h - base) / n;
  return (
    <group>
      <B w={w} d={d} y0={base} y1={h} color={c.body} r={0.6} />
      <Legs w={w} d={d} h={base} color={c.body} inset={0.04} t={0.03} />
      {Array.from({ length: n }, (_, i) => (
        <group key={i}>
          <B cz={d / 2 + 0.004} w={w - 0.03} d={0.008} y0={base + i * dh + 0.006} y1={base + (i + 1) * dh - 0.006} color={c.body} r={0.5} />
          <B cz={d / 2 + 0.012} w={Math.min(0.14, w * 0.3)} d={0.012} y0={base + (i + 0.5) * dh - 0.008} y1={base + (i + 0.5) * dh + 0.008} color="#8c8f92" m={0.6} r={0.3} />
        </group>
      ))}
    </group>
  );
}

function Shelf({ w, d, h, c }: P) {
  const t = 0.018;
  const n = Math.max(2, Math.round(h / 0.36));
  return (
    <group>
      {[-1, 1].map((s) => (
        <B key={s} cx={s * (w / 2 - t / 2)} w={t} d={d} y0={0} y1={h} color={c.body} />
      ))}
      <B cz={-d / 2 + 0.004} w={w} d={0.008} y0={0} y1={h} color={c.body} />
      {Array.from({ length: n + 1 }, (_, i) => (
        <B key={i} w={w - 2 * t} d={d} y0={(i * (h - t)) / n} y1={(i * (h - t)) / n + t} color={c.body} />
      ))}
      {/* 책 몇 권 */}
      {Array.from({ length: n }, (_, i) =>
        [0, 1, 2, 3, 4].map((k) => (
          <B key={`${i}-${k}`} cx={-w / 2 + 0.06 + k * 0.035} cz={0} w={0.028} d={d * 0.7} y0={(i * (h - t)) / n + t} y1={(i * (h - t)) / n + t + 0.2 + (k % 3) * 0.03} color={['#6d7f8c', '#b9a27f', '#8d5b4c', '#d7d2c8', '#4f5b52'][(k + i) % 5]} r={0.9} />
        )),
      )}
    </group>
  );
}

function Hanger({ w, d, h, c }: P) {
  return (
    <group>
      {[-1, 1].map((s) => (
        <group key={s}>
          <Cyl x={s * (w / 2 - 0.02)} y0={0.03} y1={h} rt={0.012} color={c.metal} m={0.6} r={0.35} />
          <B cx={s * (w / 2 - 0.02)} w={0.03} d={d} y0={0} y1={0.03} color={c.metal} m={0.6} r={0.35} />
        </group>
      ))}
      <mesh position={[0, h - 0.02, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.012, 0.012, w, 12]} />
        {mat(c.metal, 0.35, 0.6)}
      </mesh>
      {/* 걸린 옷 */}
      {Array.from({ length: Math.max(2, Math.round(w / 0.12)) }, (_, i) => i).map((i, _, a) => (
        <B key={i} cx={-w / 2 + 0.08 + (i * (w - 0.16)) / Math.max(1, a.length - 1)} w={0.02} d={d * 0.85} y0={h - 0.75 - (i % 3) * 0.12} y1={h - 0.06} color={['#d5cdc0', '#8a9aa6', '#e8e4dc', '#6f6a62'][i % 4]} r={0.95} />
      ))}
    </group>
  );
}

function Wardrobe({ w, d, h, c }: P) {
  const n = Math.max(1, Math.round(w / 0.5));
  const dw = w / n;
  return (
    <group>
      <B w={w} d={d} y0={0.04} y1={h} color={c.body} r={0.6} />
      <B w={w - 0.04} d={d - 0.04} y0={0} y1={0.04} color="#cfcac2" />
      {Array.from({ length: n }, (_, i) => (
        <group key={i}>
          <B cx={-w / 2 + (i + 0.5) * dw} cz={d / 2 + 0.004} w={dw - 0.008} d={0.008} y0={0.05} y1={h - 0.01} color={c.body} r={0.5} />
          <B cx={-w / 2 + (i + 0.5) * dw + (i % 2 ? -1 : 1) * (dw / 2 - 0.04)} cz={d / 2 + 0.014} w={0.015} d={0.012} y0={h * 0.42} y1={h * 0.58} color="#8c8f92" m={0.6} r={0.3} />
        </group>
      ))}
    </group>
  );
}

function LowCabinet({ w, d, h, c }: P) {
  return (
    <group>
      <B w={w} d={d} y0={0.08} y1={h} color={c.body} r={0.6} />
      <Legs w={w} d={d} h={0.08} color="#3a3b3d" inset={0.05} t={0.025} round />
      {[0, 1, 2].map((i) => (
        <B key={i} cx={-w / 2 + (i + 0.5) * (w / 3)} cz={d / 2 + 0.004} w={w / 3 - 0.008} d={0.008} y0={0.09} y1={h - 0.01} color={c.body} r={0.45} />
      ))}
    </group>
  );
}

function Box({ w, d, h, c }: P) {
  return <RB cy={h / 2} w={w} d={d} h={h} radius={0.012} color={c.body} r={0.7} />;
}

function Tv({ w, d, h, c }: P) {
  const panelD = 0.04;
  const standH = Math.min(0.08, h * 0.12);
  return (
    <group>
      <B w={w * 0.5} d={d} y0={0} y1={0.012} color={c.body} m={0.4} r={0.4} />
      <B w={0.06} d={0.03} y0={0.012} y1={standH} color={c.body} m={0.4} r={0.4} />
      <B w={w} d={panelD} y0={standH} y1={h} color={c.body} r={0.35} />
      <B cz={panelD / 2 + 0.001} w={w - 0.016} d={0.002} y0={standH + 0.008} y1={h - 0.008} color="#111214" r={0.08} m={0.3} />
    </group>
  );
}

function Purifier({ w, d, h, c }: P) {
  return (
    <group>
      <RB cy={h / 2} w={w} d={d} h={h} radius={Math.min(w, d) * 0.3} color={c.body} r={0.5} />
      <Cyl y0={h - 0.005} y1={h + 0.002} rt={Math.min(w, d) * 0.32} color="#c8cbce" seg={32} />
    </group>
  );
}

function Circulator({ w, h, c }: P) {
  const head = w * 0.48;
  return (
    <group>
      <Cyl y0={0} y1={0.04} rt={w * 0.45} color={c.body} seg={32} />
      <Cyl y0={0.04} y1={h - head} rt={0.02} color={c.body} />
      <mesh position={[0, h - head, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[head, head, 0.14, 32]} />
        {mat(c.body, 0.5)}
      </mesh>
      <mesh position={[0, h - head, 0.071]} castShadow>
        <circleGeometry args={[head * 0.88, 32]} />
        {mat('#b7babd', 0.5, 0.3)}
      </mesh>
    </group>
  );
}

function DryingRack({ w, d, h, c }: P) {
  return (
    <group>
      {Array.from({ length: 7 }, (_, i) => (
        <mesh key={i} position={[0, h - 0.02, -d / 2 + (i * d) / 6]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.006, 0.006, w, 6]} />
          {mat(c.metal, 0.4, 0.6)}
        </mesh>
      ))}
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => (
          <mesh key={`${sx}${sz}`} position={[sx * (w / 2 - 0.05), h / 2, sz * (d / 2 - 0.05)]} rotation={[sz * 0.25, 0, 0]} castShadow>
            <cylinderGeometry args={[0.01, 0.01, h, 8]} />
            {mat(c.metal, 0.4, 0.6)}
          </mesh>
        )),
      )}
    </group>
  );
}

function FloorLamp({ w, h, c, on, light }: P) {
  const shadeH = Math.min(0.32, h * 0.2);
  return (
    <group>
      <Cyl y0={0} y1={0.03} rt={w * 0.42} color={c.body} m={0.4} r={0.4} seg={32} />
      <Cyl y0={0.03} y1={h - shadeH * 0.6} rt={0.012} color={c.body} m={0.4} r={0.4} />
      <mesh position={[0, h - shadeH / 2, 0]} castShadow>
        <cylinderGeometry args={[w * 0.36, w * 0.5, shadeH, 32, 1, true]} />
        {glow(c.fabric, on, light)}
      </mesh>
      {on && <pointLight position={[0, h - shadeH * 0.6, 0]} intensity={LIGHT_POWER.lamp} distance={5} decay={1.7} color={light} />}
    </group>
  );
}

function TableLamp({ w, h, c, on, light }: P) {
  const shadeH = h * 0.42;
  return (
    <group>
      <mesh position={[0, (h - shadeH) * 0.45, 0]} castShadow receiveShadow>
        <sphereGeometry args={[w * 0.3, 24, 16]} />
        {mat(c.body, 0.35)}
      </mesh>
      <Cyl y0={(h - shadeH) * 0.7} y1={h - shadeH * 0.5} rt={0.008} color="#8c8f92" m={0.6} r={0.3} />
      <mesh position={[0, h - shadeH / 2, 0]} castShadow>
        <cylinderGeometry args={[w * 0.32, w * 0.5, shadeH, 32, 1, true]} />
        {glow(c.fabric, on, light)}
      </mesh>
      {on && <pointLight position={[0, h - shadeH * 0.6, 0]} intensity={LIGHT_POWER.lamp * 0.7} distance={3.5} decay={1.7} color={light} />}
    </group>
  );
}

/** 천장에 매달린 펜던트: h = 줄 길이 포함 */
function Pendant({ w, h, c, on, light }: P) {
  const shadeH = Math.min(0.24, h * 0.5);
  return (
    <group>
      <Cyl y0={shadeH} y1={h} rt={0.004} color={c.body} seg={8} />
      <Cyl y0={h - 0.015} y1={h} rt={0.05} color={c.body} seg={16} />
      <mesh position={[0, shadeH / 2, 0]} castShadow>
        <cylinderGeometry args={[w * 0.12, w * 0.5, shadeH, 32, 1, true]} />
        <meshStandardMaterial color={c.body} roughness={0.5} metalness={0.3} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0.03, 0]}>
        <sphereGeometry args={[0.045, 16, 12]} />
        <meshStandardMaterial color="#ffffff" emissive={on ? light : '#000000'} emissiveIntensity={on ? 2 : 0} />
      </mesh>
      {on && <pointLight position={[0, -0.05, 0]} intensity={LIGHT_POWER.pendant} distance={5} decay={1.7} color={light} />}
    </group>
  );
}

function LedBar({ w, d, h, c, on, light }: P) {
  return (
    <group>
      <mesh position={[0, h / 2, 0]}>
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial color={c.body} emissive={on ? light : '#000000'} emissiveIntensity={on ? 2.2 : 0} />
      </mesh>
      {on && <pointLight position={[0, h / 2, 0.15]} intensity={LIGHT_POWER.led * Math.max(1, w)} distance={2.5} decay={1.5} color={light} />}
    </group>
  );
}

function Monitor({ w, d, h, c }: P) {
  return (
    <group>
      <B cz={-d * 0.1} w={w * 0.35} d={d * 0.7} y0={0} y1={0.012} color={c.body} m={0.4} r={0.4} />
      <B cz={-d * 0.25} w={0.04} d={0.03} y0={0.012} y1={h * 0.55} color={c.body} m={0.4} r={0.4} />
      <B cz={-d * 0.15} w={w} d={0.025} y0={h * 0.3} y1={h} color={c.body} r={0.35} />
      <B cz={-d * 0.15 + 0.013} w={w - 0.014} d={0.002} y0={h * 0.3 + 0.008} y1={h - 0.008} color="#16181b" r={0.08} m={0.3} />
    </group>
  );
}

function Rug({ w, d, h, c }: P) {
  return (
    <group>
      <RB cy={h / 2} w={w} d={d} h={Math.max(h, 0.008)} radius={0.004} color={c.fabric} r={1} />
      {/* 테두리 띠 */}
      <B w={w - 0.16} d={d - 0.16} y0={h} y1={h + 0.001} color={shade(c.fabric, -0.08)} r={1} />
      <B w={w - 0.2} d={d - 0.2} y0={h + 0.001} y1={h + 0.002} color={c.fabric} r={1} />
    </group>
  );
}

function RugRound({ w, d, h, c }: P) {
  const r = Math.min(w, d) / 2;
  return (
    <group>
      <Cyl y0={0} y1={Math.max(h, 0.008)} rt={r} color={c.fabric} r={1} seg={48} />
      <Cyl y0={h} y1={h + 0.001} rt={r * 0.82} color={shade(c.fabric, -0.08)} r={1} seg={48} />
      <Cyl y0={h + 0.001} y1={h + 0.002} rt={r * 0.76} color={c.fabric} r={1} seg={48} />
    </group>
  );
}

/** 커튼: 양옆으로 걷힌 주름 커튼 + 레일 */
function Curtain({ w, d, h, c }: P) {
  const panelW = Math.max(0.2, w * 0.2);
  const folds = Math.max(4, Math.round(panelW / 0.07));
  const fw = panelW / folds;
  return (
    <group>
      <mesh position={[0, h - 0.02, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.012, 0.012, w, 12]} />
        {mat('#9a9590', 0.4, 0.6)}
      </mesh>
      {[-1, 1].map((side) =>
        Array.from({ length: folds }, (_, i) => (
          <mesh key={`${side}${i}`} position={[side * (w / 2 - panelW + fw * (i + 0.5)), (h - 0.04) / 2, (i % 2 ? 0.25 : -0.25) * d]} castShadow receiveShadow>
            <boxGeometry args={[fw * 1.15, h - 0.04, d * 0.35]} />
            {mat(c.fabric, 0.95)}
          </mesh>
        )),
      )}
      {/* 속커튼(반투명) */}
      <mesh position={[0, (h - 0.04) / 2, -d * 0.4]}>
        <planeGeometry args={[w - panelW * 2, h - 0.06]} />
        <meshStandardMaterial color="#ffffff" transparent opacity={0.28} roughness={1} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
    </group>
  );
}

/** 화분: 화분 + 잎 덩어리 (크기에 따라 잎 수가 달라진다) */
function Plant({ w, d, h, c }: P) {
  const potH = Math.min(0.32, h * 0.3);
  const potR = Math.min(w, d) * 0.32;
  const leaves = useMemo(() => {
    let seed = Math.round(h * 1000) + 3;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const n = h > 1 ? 14 : h > 0.5 ? 9 : 5;
    return Array.from({ length: n }, (_, i) => {
      const a = i * 2.4 + rnd();
      const t = 0.35 + rnd() * 0.65;
      return {
        x: Math.cos(a) * (w * 0.32) * t,
        z: Math.sin(a) * (d * 0.32) * t,
        y: potH + (h - potH) * (0.35 + rnd() * 0.5),
        s: Math.min(w, d) * (0.16 + rnd() * 0.1),
        g: ['#4f7a4a', '#5f8d53', '#3f6a40', '#6b9a5c'][i % 4],
      };
    });
  }, [w, d, h, potH]);
  return (
    <group>
      <Cyl y0={0} y1={potH} rt={potR} rb={potR * 0.8} color={c.body} r={0.8} seg={28} />
      <Cyl y0={potH - 0.02} y1={potH} rt={potR * 0.92} color="#5a4636" r={1} seg={28} />
      <Cyl y0={potH} y1={potH + (h - potH) * 0.55} rt={0.01} color="#5b6b3c" seg={8} />
      {leaves.map((l, i) => (
        <mesh key={i} position={[l.x, l.y, l.z]} scale={[1, 0.7, 1]} castShadow receiveShadow>
          <icosahedronGeometry args={[l.s, 1]} />
          <meshStandardMaterial color={l.g} roughness={0.8} flatShading />
        </mesh>
      ))}
    </group>
  );
}

function WallTv({ w, d, h, c }: P) {
  return (
    <group>
      <B w={w} d={d} y0={0} y1={h} color={c.body} r={0.35} />
      <B cz={d / 2 + 0.001} w={w - 0.012} d={0.002} y0={0.006} y1={h - 0.006} color="#111214" r={0.08} m={0.3} />
    </group>
  );
}

function WallShelf({ w, d, h, c }: P) {
  return (
    <group>
      <B w={w} d={d} y0={0} y1={h} color={c.body} r={0.6} />
      <B cx={-w * 0.3} w={0.1} d={d * 0.7} y0={h} y1={h + 0.14} color="#d9d3c7" r={0.9} />
      <B cx={-w * 0.18} w={0.03} d={d * 0.7} y0={h} y1={h + 0.2} color="#6d7f8c" r={0.9} />
      <B cx={-w * 0.14} w={0.025} d={d * 0.7} y0={h} y1={h + 0.18} color="#b9a27f" r={0.9} />
      <Cyl x={w * 0.28} y0={h} y1={h + 0.09} rt={0.04} color="#e8e2d8" />
      <mesh position={[w * 0.28, h + 0.13, 0]} castShadow>
        <icosahedronGeometry args={[0.06, 1]} />
        <meshStandardMaterial color="#5f8d53" flatShading roughness={0.8} />
      </mesh>
    </group>
  );
}

function Frame({ w, d, h, c }: P) {
  const f = Math.min(0.03, w * 0.08);
  return (
    <group>
      <B w={w} d={d} y0={0} y1={h} color={c.body} r={0.5} />
      <B cz={d / 2 + 0.001} w={w - 2 * f} d={0.002} y0={f} y1={h - f} color="#f3f0ea" r={0.9} />
      <B cz={d / 2 + 0.002} w={(w - 2 * f) * 0.6} d={0.002} y0={h * 0.25} y1={h * 0.75} color="#d9c2a3" r={0.9} />
      <B cx={w * 0.08} cz={d / 2 + 0.003} w={(w - 2 * f) * 0.3} d={0.002} y0={h * 0.4} y1={h * 0.62} color="#8a9b88" r={0.9} />
    </group>
  );
}

function Mirror({ w, d, h, c }: P) {
  const f = 0.025;
  return (
    <group>
      <B w={w} d={d} y0={0} y1={h} color={c.body} r={0.5} />
      <mesh position={[0, h / 2, d / 2 + 0.001]}>
        <planeGeometry args={[w - 2 * f, h - 2 * f]} />
        <meshStandardMaterial color="#e6edf0" metalness={1} roughness={0.04} />
      </mesh>
    </group>
  );
}

// ── 사진으로 만든 물건 ──
const photoCache = new Map<string, THREE.Texture>();
function usePhotoTexture(src: string) {
  const invalidate = useThree((s) => s.invalidate);
  const tex = useMemo(() => {
    const hit = photoCache.get(src);
    if (hit) return hit;
    // 화면은 변화가 있을 때만 그리므로(demand) 사진이 다 읽히면 한 번 다시 그린다
    const t = new THREE.TextureLoader().load(src, () => invalidate());
    t.colorSpace = THREE.SRGBColorSpace;
    photoCache.set(src, t);
    return t;
  }, [src, invalidate]);
  return tex;
}

function Photo({ w, d, h, c, it }: P) {
  const photo = it.photo;
  const tex = usePhotoTexture(photo?.src ?? '');
  if (!photo) return <Box w={w} d={d} h={h} c={c} it={it} />;
  if (photo.mode === 'box') {
    return (
      <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial attach="material-0" color={photo.avg} roughness={0.8} />
        <meshStandardMaterial attach="material-1" color={photo.avg} roughness={0.8} />
        <meshStandardMaterial attach="material-2" color={photo.avg} roughness={0.8} />
        <meshStandardMaterial attach="material-3" color={photo.avg} roughness={0.8} />
        <meshStandardMaterial attach="material-4" map={tex} roughness={0.8} />
        <meshStandardMaterial attach="material-5" color={photo.avg} roughness={0.8} />
      </mesh>
    );
  }
  // 배경을 지운 사진을 세운다 + 바닥에 옅은 그림자
  return (
    <group>
      <mesh position={[0, h / 2, 0]} castShadow>
        <planeGeometry args={[w, h]} />
        <meshStandardMaterial map={tex} transparent alphaTest={0.4} side={THREE.DoubleSide} roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.003, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[w * 0.95, Math.max(0.05, d * 0.95)]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.12} depthWrite={false} />
      </mesh>
    </group>
  );
}

/** 색을 조금 어둡게(-) / 밝게(+) */
function shade(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.round(Math.min(255, Math.max(0, v + 255 * amt))).toString(16).padStart(2, '0');
  return `#${f(n >> 16)}${f((n >> 8) & 255)}${f(n & 255)}`;
}

const MODELS: Record<string, (p: P) => ReactNode> = {
  bed: Bed,
  sofa: Sofa,
  beanbag: Beanbag,
  cushion: Cushion,
  table: Table,
  tableRound: TableRound,
  desk: Desk,
  officeChair: OfficeChair,
  chair: Chair,
  stool: Stool,
  chest: Chest,
  shelf: Shelf,
  hanger: Hanger,
  wardrobe: Wardrobe,
  lowCabinet: LowCabinet,
  box: Box,
  tv: Tv,
  purifier: Purifier,
  circulator: Circulator,
  dryingRack: DryingRack,
  floorLamp: FloorLamp,
  tableLamp: TableLamp,
  pendant: Pendant,
  ledBar: LedBar,
  monitor: Monitor,
  rug: Rug,
  rugRound: RugRound,
  curtain: Curtain,
  plant: Plant,
  wallTv: WallTv,
  wallShelf: WallShelf,
  frame: Frame,
  mirror: Mirror,
  photo: Photo,
  custom: Box,
};

export function FurnitureModel({ item, model, on, light }: { item: PlacedItem; model: string; on?: boolean; light?: string }) {
  const M = MODELS[model] ?? Box;
  return <M w={item.size.w} d={item.size.d} h={item.size.h} c={item.colors} it={item} on={on} light={light} />;
}
