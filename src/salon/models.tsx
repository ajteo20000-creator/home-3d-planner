// 미용실 물건 3D 모델. 로컬 좌표: 가운데 정렬, 바닥 y=0, 정면 = +z
import { RoundedBox } from '@react-three/drei';
import { useMemo, type ReactNode } from 'react';
import * as THREE from 'three';
import type { Item } from './data';
import { textTexture } from './graphics';
import { useCoverTexture, useImageTexture } from './images';
import { wallOf } from './place';

interface P {
  it: Item;
  w: number;
  d: number;
  h: number;
  night: boolean;
}

const M = ({ color, r = 0.7, m = 0 }: { color: string; r?: number; m?: number }) => <meshStandardMaterial color={color} roughness={r} metalness={m} />;

function B({ x = 0, z = 0, w, d, y0, y1, color, r = 0.7, m = 0, cast = true }: { x?: number; z?: number; w: number; d: number; y0: number; y1: number; color: string; r?: number; m?: number; cast?: boolean }) {
  return (
    <mesh position={[x, (y0 + y1) / 2, z]} castShadow={cast} receiveShadow>
      <boxGeometry args={[Math.max(w, 0.001), Math.max(y1 - y0, 0.001), Math.max(d, 0.001)]} />
      <M color={color} r={r} m={m} />
    </mesh>
  );
}

function Cyl({ x = 0, z = 0, y0, y1, r: rad, rb, color, rough = 0.5, m = 0, seg = 24 }: { x?: number; z?: number; y0: number; y1: number; r: number; rb?: number; color: string; rough?: number; m?: number; seg?: number }) {
  return (
    <mesh position={[x, (y0 + y1) / 2, z]} castShadow receiveShadow>
      <cylinderGeometry args={[rad, rb ?? rad, Math.max(y1 - y0, 0.001), seg]} />
      <M color={color} r={rough} m={m} />
    </mesh>
  );
}

function RB({ x = 0, z = 0, cy, w, d, h, radius = 0.03, color, r = 0.9 }: { x?: number; z?: number; cy: number; w: number; d: number; h: number; radius?: number; color: string; r?: number }) {
  const rad = Math.max(0.002, Math.min(radius, w / 2 - 0.001, d / 2 - 0.001, h / 2 - 0.001));
  return (
    <RoundedBox args={[w, h, d]} radius={rad} smoothness={3} position={[x, cy, z]} castShadow receiveShadow>
      <M color={color} r={r} />
    </RoundedBox>
  );
}

/** 빛나는 화면(LED·네온): 톤매핑 없이 밝게 */
function Screen({ tex, w, h, z = 0, y, bright = 1, transparent = false }: { tex: THREE.Texture | null; w: number; h: number; z?: number; y: number; bright?: number; transparent?: boolean }) {
  return (
    <mesh position={[0, y, z]}>
      <planeGeometry args={[w, h]} />
      <meshBasicMaterial map={tex ?? undefined} color={new THREE.Color(bright, bright, bright)} toneMapped={false} transparent={transparent} depthWrite={!transparent} />
    </mesh>
  );
}

// ── 시술 공간 ──
function Station({ it, w, d, h }: P) {
  const back = -d / 2;
  const deskD = 0.32;
  const chairZ = d / 2 - 0.3;
  const c2 = it.color2 ?? '#2a2b2d';
  const on = it.on !== false;
  return (
    <group>
      {/* 경대 + 거울 */}
      <B z={back + deskD / 2} w={w} d={deskD} y0={0.72} y1={0.78} color={it.color} r={0.5} />
      <B z={back + deskD / 2} w={w * 0.4} d={deskD - 0.04} y0={0.42} y1={0.72} color={it.color} />
      <B z={back + 0.02} w={w} d={0.04} y0={0.78} y1={h} color={it.color} r={0.6} />
      <mesh position={[0, (0.86 + h - 0.08) / 2, back + 0.045]}>
        <planeGeometry args={[w - 0.12, h - 0.94]} />
        <meshStandardMaterial color="#e3ebee" metalness={1} roughness={0.05} />
      </mesh>
      {/* 거울 테두리 LED */}
      {on && (
        <>
          {[-1, 1].map((sx) => (
            <mesh key={sx} position={[sx * (w / 2 - 0.035), (0.86 + h - 0.08) / 2, back + 0.05]}>
              <boxGeometry args={[0.015, h - 0.94, 0.01]} />
              <meshBasicMaterial color={it.lightColor ?? '#fff4e0'} toneMapped={false} />
            </mesh>
          ))}
        </>
      )}
      {/* 시술 의자 */}
      <Cyl z={chairZ} y0={0} y1={0.03} r={0.26} color="#8f9396" m={0.8} rough={0.25} />
      <Cyl z={chairZ} y0={0.03} y1={0.38} r={0.04} color="#8f9396" m={0.8} rough={0.25} />
      <RB z={chairZ} cy={0.46} w={0.52} d={0.5} h={0.14} radius={0.05} color={c2} r={0.55} />
      <RB z={chairZ - 0.23} cy={0.8} w={0.48} d={0.08} h={0.55} radius={0.04} color={c2} r={0.55} />
      {[-1, 1].map((sx) => (
        <RB key={sx} x={sx * 0.28} z={chairZ - 0.02} cy={0.62} w={0.07} d={0.42} h={0.06} radius={0.025} color={c2} r={0.55} />
      ))}
      <B z={chairZ + 0.32} w={0.36} d={0.12} y0={0.12} y1={0.15} color="#8f9396" m={0.8} r={0.25} />
    </group>
  );
}

function Shampoo({ it, w, d }: P) {
  const back = -d / 2;
  const c2 = it.color2 ?? '#f5f5f3';
  return (
    <group>
      {/* 세면 유닛 */}
      <B z={back + 0.22} w={w} d={0.44} y0={0} y1={0.82} color={it.color} r={0.5} />
      <mesh position={[0, 0.84, back + 0.24]} castShadow>
        <cylinderGeometry args={[0.24, 0.17, 0.1, 32]} />
        <M color={c2} r={0.2} />
      </mesh>
      <Cyl x={0} z={back + 0.06} y0={0.82} y1={1.0} r={0.012} color="#9ea2a5" m={0.9} rough={0.2} />
      {/* 의자: 세면볼 쪽으로 기울어진 등받이 + 다리받침 */}
      <B z={0.05} w={w * 0.8} d={0.5} y0={0} y1={0.36} color={it.color} r={0.5} />
      <RB z={0.08} cy={0.44} w={w * 0.86} d={0.5} h={0.14} radius={0.05} color={it.color} r={0.6} />
      <mesh position={[0, 0.66, -0.25]} rotation={[-0.75, 0, 0]} castShadow>
        <boxGeometry args={[w * 0.82, 0.55, 0.1]} />
        <M color={it.color} r={0.6} />
      </mesh>
      <mesh position={[0, 0.34, d / 2 - 0.2]} rotation={[0.35, 0, 0]} castShadow>
        <boxGeometry args={[w * 0.7, 0.08, 0.4]} />
        <M color={it.color} r={0.6} />
      </mesh>
    </group>
  );
}

function Trolley({ it, w, d, h }: P) {
  return (
    <group>
      {[0.12, h * 0.5, h - 0.03].map((y, i) => (
        <B key={i} w={w} d={d} y0={y} y1={y + 0.025} color={it.color} r={0.4} />
      ))}
      {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => <Cyl key={`${sx}${sz}`} x={sx * (w / 2 - 0.02)} z={sz * (d / 2 - 0.02)} y0={0.04} y1={h} r={0.01} color="#9ea2a5" m={0.8} rough={0.3} />))}
      {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => <Cyl key={`w${sx}${sz}`} x={sx * (w / 2 - 0.03)} z={sz * (d / 2 - 0.03)} y0={0} y1={0.04} r={0.02} color="#2a2b2d" />))}
      {[-0.1, 0, 0.1].map((x, i) => (
        <Cyl key={i} x={x} y0={h - 0.005} y1={h + 0.12 + i * 0.02} r={0.025} color={['#ffffff', '#E8002D', '#3D0010'][i]} rough={0.3} />
      ))}
    </group>
  );
}

// ── 대기·카운터 ──
function Sofa({ it, w, d, h }: P) {
  const seatH = 0.42, arm = 0.14, backD = 0.18;
  return (
    <group>
      {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => <Cyl key={`${sx}${sz}`} x={sx * (w / 2 - 0.06)} z={sz * (d / 2 - 0.06)} y0={0} y1={0.08} r={0.015} color="#3a3b3d" />))}
      <RB cy={(0.08 + seatH) / 2} w={w} d={d} h={seatH - 0.08} radius={0.04} color={it.color} />
      <RB z={-d / 2 + backD / 2} cy={(seatH + h) / 2} w={w - 2 * arm} d={backD} h={h - seatH} radius={0.05} color={it.color} />
      {[-1, 1].map((sx) => (
        <RB key={sx} x={sx * (w / 2 - arm / 2)} cy={(0.08 + 0.62) / 2} w={arm} d={d} h={0.54} radius={0.05} color={it.color} />
      ))}
    </group>
  );
}

function Counter({ it, w, d, h }: P) {
  const fh = h - 0.12;
  const img = useCoverTexture(it.image, w / fh);
  const logo = useImageTexture(it.logo);
  const la = logo?.image && (logo.image as HTMLImageElement).width ? (logo.image as HTMLImageElement).width / (logo.image as HTMLImageElement).height : 2;
  const lw = Math.min(w * 0.3, fh * 0.225 * la); // 로고는 은은하게(앞면의 절반 크기)
  return (
    <group>
      <B w={w} d={d} y0={0.04} y1={h - 0.03} color={it.color} r={0.45} />
      <B w={w + 0.04} d={d + 0.04} y0={h - 0.03} y1={h} color="#e9e4dc" r={0.35} />
      <B w={w - 0.04} d={d - 0.04} y0={0} y1={0.04} color="#2a2b2d" />
      {/* 앞면: 이미지(전면 그래픽) > 로고 > 포인트 띠 */}
      {img ? (
        <mesh position={[0, 0.06 + fh / 2, d / 2 + 0.002]}>
          <planeGeometry args={[w, fh]} />
          <meshStandardMaterial map={img} roughness={0.5} />
        </mesh>
      ) : (
        <B z={d / 2 + 0.002} w={w} d={0.004} y0={h * 0.55} y1={h * 0.55 + 0.06} color={it.color2 ?? '#E8002D'} r={0.4} />
      )}
      {!img && logo && (
        <mesh position={[0, h * 0.32, d / 2 + 0.003]}>
          <planeGeometry args={[lw, lw / la]} />
          <meshStandardMaterial map={logo} transparent roughness={0.5} />
        </mesh>
      )}
      {/* 모니터·카드단말 */}
      <B x={-w * 0.2} z={-d * 0.15} w={0.4} d={0.02} y0={h + 0.06} y1={h + 0.3} color="#1d1e20" r={0.3} />
      <B x={-w * 0.2} z={-d * 0.15} w={0.03} d={0.03} y0={h} y1={h + 0.08} color="#1d1e20" />
      <B x={w * 0.25} z={0} w={0.08} d={0.15} y0={h} y1={h + 0.04} color="#1d1e20" />
    </group>
  );
}

const PRODUCT_COLORS = ['#ffffff', '#E8002D', '#3D0010', '#CFCBBF', '#ffffff', '#2a2b2d'];

function Products({ w, d, y, n }: { w: number; d: number; y: number; n: number }) {
  return (
    <>
      {Array.from({ length: n }, (_, i) => {
        const x = -w / 2 + (w / n) * (i + 0.5);
        const ph = 0.16 + ((i * 7) % 3) * 0.03;
        const c = PRODUCT_COLORS[i % PRODUCT_COLORS.length];
        return (
          <group key={i}>
            <Cyl x={x} z={d * 0.05} y0={y} y1={y + ph} r={0.032} color={c} rough={0.3} seg={16} />
            <Cyl x={x} z={d * 0.05} y0={y + ph} y1={y + ph + 0.035} r={0.014} color={i % 2 ? '#2a2b2d' : '#d8d8d6'} seg={12} />
          </group>
        );
      })}
    </>
  );
}

function Display({ it, w, d, h }: P) {
  const t = 0.02;
  const n = 5;
  return (
    <group>
      {[-1, 1].map((sx) => (
        <B key={sx} x={sx * (w / 2 - t / 2)} w={t} d={d} y0={0} y1={h} color={it.color} r={0.5} />
      ))}
      <B z={-d / 2 + 0.005} w={w} d={0.01} y0={0} y1={h} color={it.color} r={0.6} />
      {Array.from({ length: n + 1 }, (_, i) => {
        const y = 0.08 + (i * (h - 0.1)) / n;
        return (
          <group key={i}>
            <B w={w - 2 * t} d={d} y0={y} y1={y + t} color={it.color} r={0.5} />
            {i < n && i > 0 && <Products w={w - 0.1} d={d} y={y + t} n={Math.max(3, Math.round((w - 0.1) / 0.1))} />}
          </group>
        );
      })}
    </group>
  );
}

function Plant({ it, w, d, h }: P) {
  const potH = Math.min(0.32, h * 0.3), potR = Math.min(w, d) * 0.32;
  const leaves = useMemo(() => {
    let seed = Math.round(h * 1000) + 3;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    return Array.from({ length: h > 1 ? 14 : 8 }, (_, i) => {
      const a = i * 2.4 + rnd(), t = 0.35 + rnd() * 0.65;
      return { x: Math.cos(a) * w * 0.32 * t, z: Math.sin(a) * d * 0.32 * t, y: potH + (h - potH) * (0.35 + rnd() * 0.5), s: Math.min(w, d) * (0.16 + rnd() * 0.1), g: ['#4f7a4a', '#5f8d53', '#3f6a40', '#6b9a5c'][i % 4] };
    });
  }, [w, d, h, potH]);
  return (
    <group>
      <Cyl y0={0} y1={potH} r={potR} rb={potR * 0.8} color={it.color} rough={0.8} seg={28} />
      {leaves.map((l, i) => (
        <mesh key={i} position={[l.x, l.y, l.z]} scale={[1, 0.7, 1]} castShadow>
          <icosahedronGeometry args={[l.s, 1]} />
          <meshStandardMaterial color={l.g} roughness={0.8} flatShading />
        </mesh>
      ))}
    </group>
  );
}

// ── 홍보물 ──
function Poster({ it, w, d, h }: P) {
  const tex = useCoverTexture(it.image, w / h);
  const f = Math.min(0.025, w * 0.05);
  return (
    <group>
      <B w={w} d={d} y0={0} y1={h} color={it.color} r={0.4} />
      <mesh position={[0, h / 2, d / 2 + 0.001]}>
        <planeGeometry args={[w - 2 * f, h - 2 * f]} />
        <meshStandardMaterial map={tex ?? undefined} color={tex ? '#ffffff' : '#eeeeee'} roughness={0.5} />
      </mesh>
    </group>
  );
}

function Sheet({ it, w, h }: P) {
  const tex = useCoverTexture(it.image, w / h);
  // 앞(유리)에 붙인 시트지는 거리에서 바로 읽히게 바깥을 향한다(안에서는 뒤집혀 보임)
  const glass = wallOf(it.rot) === 'front';
  return (
    <mesh position={[0, h / 2, glass ? -0.002 : 0.002]} rotation={[0, glass ? Math.PI : 0, 0]} receiveShadow>
      <planeGeometry args={[w, h]} />
      <meshStandardMaterial map={tex ?? undefined} color={tex ? '#ffffff' : it.color} roughness={0.7} side={THREE.DoubleSide} polygonOffset polygonOffsetFactor={-1} transparent={(it.see ?? 0) > 0} opacity={1 - (it.see ?? 0)} depthWrite={!((it.see ?? 0) > 0)} />
    </mesh>
  );
}

function XBanner({ it, w, d, h }: P) {
  const tex = useCoverTexture(it.image, (w * 0.92) / (h - 0.06));
  const bw = w * 0.92;
  return (
    <group>
      {/* X자 다리 */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[0, h / 2, -0.03]} rotation={[0, 0, s * Math.atan2(bw, h)]}>
          <cylinderGeometry args={[0.006, 0.006, Math.hypot(bw, h), 8]} />
          <M color="#9ea2a5" m={0.8} r={0.3} />
        </mesh>
      ))}
      {[-1, 1].map((s) => (
        <mesh key={`f${s}`} position={[s * w * 0.3, 0.01, -d * 0.1]} rotation={[0, s * 0.5, 0]}>
          <boxGeometry args={[0.02, 0.02, d * 0.9]} />
          <M color="#2a2b2d" />
        </mesh>
      ))}
      <mesh position={[0, h / 2 + 0.02, 0]} castShadow>
        <planeGeometry args={[bw, h - 0.06]} />
        <meshStandardMaterial map={tex ?? undefined} roughness={0.7} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

function WallShelf({ it, w, d, h }: P) {
  return (
    <group>
      <B w={w} d={d} y0={0} y1={h} color={it.color} r={0.5} />
      <Products w={w - 0.08} d={d} y={h} n={Math.max(3, Math.round((w - 0.08) / 0.1))} />
    </group>
  );
}

// ── LED·조명 ──
function Cube({ it, w, h, night }: P) {
  const tex = useCoverTexture(it.image, 1);
  const c = w; // 큐브 한 변
  const poleH = Math.max(0.1, h - c);
  const on = it.on !== false;
  const bright = on ? (night ? 1.15 : 1) : 0.08;
  return (
    <group>
      <B w={c * 0.9} d={c * 0.9} y0={0} y1={0.012} color={it.color} r={0.5} m={0.3} />
      <B w={0.14} d={0.14} y0={0.012} y1={poleH} color={it.color} r={0.5} m={0.3} />
      <B w={c} d={c} y0={poleH} y1={h} color="#0b0b0c" r={0.4} />
      {/* 4면 + 윗면 영상 */}
      {[0, 1, 2, 3].map((i) => (
        <group key={i} rotation={[0, (i * Math.PI) / 2, 0]}>
          <Screen tex={tex} w={c - 0.006} h={c - 0.006} z={c / 2 + 0.001} y={poleH + c / 2} bright={bright} />
        </group>
      ))}
      <mesh position={[0, h + 0.001, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[c - 0.006, c - 0.006]} />
        <meshBasicMaterial map={tex ?? undefined} color={new THREE.Color(bright, bright, bright)} toneMapped={false} />
      </mesh>
    </group>
  );
}

function LedPanel({ it, w, d, h, night }: P) {
  const tex = useCoverTexture(it.image, (w - 0.03) / (h - 0.03));
  const on = it.on !== false;
  return (
    <group>
      <B w={w} d={d} y0={0} y1={h} color={it.color} r={0.4} />
      <Screen tex={tex} w={w - 0.03} h={h - 0.03} z={d / 2 + 0.001} y={h / 2} bright={on ? (night ? 1.1 : 1) : 0.06} />
      {on && night && <pointLight position={[0, h / 2, 0.4]} intensity={1} distance={2.5} decay={1.6} color="#ff6a80" />}
    </group>
  );
}

/** 가로 LED 스탠드: 128×48cm 화면(1280×480 영상) + 두 다리 */
function LedStand({ it, w, d, h, night }: P) {
  const sh = Math.min(h * 0.5, w * (48 / 128)); // 화면 높이(가로:세로 = 1280:480)
  const y0 = h - sh;
  const tex = useCoverTexture(it.image, (w - 0.02) / (sh - 0.02));
  const on = it.on !== false;
  const legX = w * 0.32;
  return (
    <group>
      {[-legX, legX].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <B w={0.06} d={d} y0={0} y1={0.03} color={it.color} r={0.5} m={0.3} />
          <B w={0.04} d={0.04} y0={0.03} y1={y0 + 0.05} color={it.color} r={0.5} m={0.3} />
        </group>
      ))}
      <group position={[0, 0, 0]}>
        <B w={w} d={0.05} y0={y0} y1={h} color="#0b0b0c" r={0.4} />
        <Screen tex={tex} w={w - 0.02} h={sh - 0.02} z={0.026} y={y0 + sh / 2} bright={on ? (night ? 1.1 : 1) : 0.06} />
      </group>
    </group>
  );
}

function Neon({ it, w, d, h, night }: P) {
  const on = it.on !== false;
  const tex = useMemo(() => textTexture({ style: 'neon', text: it.text || ' ', bg: 'transparent', fg: it.textColor ?? '#ff2d55', aspect: w / h, font: it.font }), [it.text, it.textColor, w, h, it.font]);
  return (
    <group>
      {/* 투명 아크릴 판 */}
      <mesh position={[0, h / 2, 0]}>
        <boxGeometry args={[w, h, d * 0.5]} />
        <meshStandardMaterial color="#ffffff" transparent opacity={0.08} roughness={0.1} depthWrite={false} />
      </mesh>
      <Screen tex={tex} w={w} h={h} z={d / 2 + 0.002} y={h / 2} bright={on ? 1.2 : 0.25} transparent />
      {on && night && <pointLight position={[0, h / 2, 0.35]} intensity={1.4} distance={2.2} decay={1.6} color={it.textColor ?? '#ff2d55'} />}
    </group>
  );
}

/** 천장 레일 + 스팟 3개(실제 스포트라이트) */
function Rail({ it, w, h, night }: P) {
  const on = it.on !== false;
  const n = Math.max(2, Math.min(5, Math.round(w / 0.6)));
  const heads = Array.from({ length: n }, (_, i) => -w / 2 + (w / n) * (i + 0.5));
  const color = it.lightColor ?? '#fff1d6';
  return (
    <group>
      <B w={w} d={0.04} y0={h - 0.035} y1={h} color={it.color} r={0.4} m={0.3} />
      {heads.map((x, i) => (
        <group key={i} position={[x, h - 0.04, 0]}>
          <Cyl y0={-0.05} y1={0} r={0.008} color={it.color} />
          <group position={[0, -0.08, 0]} rotation={[0.45 * (i % 2 ? 1 : -1), 0, 0]}>
            <mesh castShadow>
              <cylinderGeometry args={[0.035, 0.03, 0.11, 20]} />
              <M color={it.color} r={0.4} m={0.3} />
            </mesh>
            <mesh position={[0, -0.056, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <circleGeometry args={[0.028, 20]} />
              <meshBasicMaterial color={on ? color : '#333'} toneMapped={false} side={THREE.DoubleSide} />
            </mesh>
          </group>
          {on && night && i === Math.floor(n / 2) && <SpotDown color={color} intensity={12} tilt={0} />}
        </group>
      ))}
    </group>
  );
}

function SpotDown({ color, intensity, tilt }: { color: string; intensity: number; tilt: number }) {
  const target = useMemo(() => {
    const o = new THREE.Object3D();
    o.position.set(0, -2.2, Math.sin(tilt) * -2.2);
    return o;
  }, [tilt]);
  return (
    <group position={[0, -0.14, 0]}>
      <primitive object={target} />
      <spotLight target={target} intensity={intensity} angle={0.42} penumbra={0.6} distance={5} decay={1.6} color={color} />
    </group>
  );
}

function LedLine({ it, w, d, h, night }: P) {
  const on = it.on !== false;
  return (
    <group>
      <B w={w} d={d} y0={h * 0.4} y1={h} color={it.color} r={0.4} />
      <mesh position={[0, h * 0.4 - 0.001, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[w - 0.02, d - 0.012]} />
        <meshBasicMaterial color={on ? it.lightColor ?? '#ffffff' : '#555'} toneMapped={false} side={THREE.DoubleSide} />
      </mesh>
      {on && night && <pointLight position={[0, -0.2, 0]} intensity={2.2 * Math.max(1, w)} distance={4} decay={1.6} color={it.lightColor} />}
    </group>
  );
}

function Pendant({ it, w, h, night }: P) {
  const on = it.on !== false;
  const shadeH = Math.min(0.24, h * 0.5);
  return (
    <group>
      <Cyl y0={shadeH} y1={h} r={0.004} color={it.color} seg={8} />
      <mesh position={[0, shadeH / 2, 0]} castShadow>
        <cylinderGeometry args={[w * 0.12, w * 0.5, shadeH, 32, 1, true]} />
        <meshStandardMaterial color={it.color} roughness={0.5} metalness={0.3} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0.03, 0]}>
        <sphereGeometry args={[0.045, 16, 12]} />
        <meshBasicMaterial color={on ? it.lightColor ?? '#ffe2b8' : '#444'} toneMapped={false} />
      </mesh>
      {on && night && <pointLight position={[0, -0.05, 0]} intensity={2.6} distance={4} decay={1.7} color={it.lightColor} />}
    </group>
  );
}

// ── 간판·외관 ──
function Sign({ it, w, d, h, night }: P) {
  const img = useCoverTexture(it.image, (w - 0.02) / (h - 0.02));
  const txt = useMemo(() => textTexture({ style: 'sign', text: it.text || ' ', sub: it.sub || undefined, small: it.small || undefined, bg: it.color, fg: it.textColor ?? '#ffffff', aspect: w / h, logo: it.logo, font: it.font }), [it.text, it.sub, it.small, it.color, it.textColor, w, h, it.logo, it.font]);
  const on = it.on !== false;
  const tex = img ?? txt;
  return (
    <group>
      <B w={w} d={d} y0={0} y1={h} color={it.color} r={0.5} />
      <mesh position={[0, h / 2, d / 2 + 0.001]}>
        <planeGeometry args={[w - 0.02, h - 0.02]} />
        {on && night ? <meshBasicMaterial map={tex} toneMapped={false} /> : <meshStandardMaterial map={tex} roughness={0.5} emissiveMap={tex} emissive={on ? '#ffffff' : '#000000'} emissiveIntensity={on ? 0.35 : 0} />}
      </mesh>
      {on && night && <pointLight position={[0, h / 2, d / 2 + 0.6]} intensity={2} distance={3} decay={1.6} color="#ffffff" />}
    </group>
  );
}

function ProjSign({ it, w, d, h, night }: P) {
  const img = useCoverTexture(it.image, (d - 0.08) / (h - 0.02));
  const text = useMemo(() => textTexture({ style: 'sign', text: it.text || ' ', bg: it.color, fg: it.textColor ?? '#ffffff', aspect: d / h, logo: it.logo }), [it.text, it.color, it.textColor, d, h, it.logo]);
  const txt = img ?? text;
  const on = it.on !== false;
  return (
    <group>
      <B z={d / 2 - 0.03} w={0.04} d={0.06} y0={h * 0.3} y1={h * 0.7} color="#2a2b2d" />
      <B w={w} d={d - 0.06} y0={0} y1={h} color={it.color} r={0.5} />
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (w / 2 + 0.001), h / 2, 0]} rotation={[0, (s * Math.PI) / 2, 0]}>
          <planeGeometry args={[d - 0.08, h - 0.02]} />
          {on && night ? <meshBasicMaterial map={txt} toneMapped={false} /> : <meshStandardMaterial map={txt} roughness={0.5} emissiveMap={txt} emissive={on ? '#ffffff' : '#000000'} emissiveIntensity={on ? 0.35 : 0} />}
        </mesh>
      ))}
    </group>
  );
}

function Zone({ it, w, d }: P) {
  const img = useCoverTexture(it.image, w / d);
  const txtTex = useMemo(() => textTexture({ style: 'zone', text: it.text || ' ', bg: it.color, fg: it.textColor ?? '#ffffff', aspect: w / d }), [it.text, it.color, it.textColor, w, d]);
  const tex = img ?? txtTex;
  // 바닥에 누운 표시: 정면(+z) 쪽이 글자 아래쪽
  return (
    <mesh position={[0, 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[w, d]} />
      <meshStandardMaterial map={tex} transparent roughness={0.8} depthWrite={false} polygonOffset polygonOffsetFactor={-2} />
    </mesh>
  );
}

// ── 헤드스파 ──
/** 헤드스파 베드: 받침 + 쿠션 매트 + 머리 쪽(-z) 세면볼 + 접은 수건 */
function SpaBed({ it, w, d, h }: P) {
  const bowlZ = -d / 2 + 0.2;
  const matD = d - 0.42;
  return (
    <group>
      <B z={0.1} w={w * 0.7} d={d * 0.7} y0={0} y1={h - 0.2} color={it.color2 ?? '#1d1e20'} r={0.5} />
      <RB z={-d / 2 + 0.42 + matD / 2} cy={h - 0.11} w={w} d={matD} h={0.2} radius={0.06} color={it.color} />
      {/* 세면볼 받침 + 볼 */}
      <B z={bowlZ} w={w * 0.75} d={0.4} y0={0} y1={h - 0.12} color={it.color2 ?? '#1d1e20'} r={0.4} />
      <mesh position={[0, h - 0.02, bowlZ]} castShadow>
        <sphereGeometry args={[0.22, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
        <meshStandardMaterial color="#f5f5f2" roughness={0.25} side={THREE.DoubleSide} />
      </mesh>
      <Cyl x={0} z={bowlZ - 0.2} y0={h - 0.02} y1={h + 0.2} r={0.015} color="#c0c3c6" m={0.8} rough={0.3} />
      {/* 수건 */}
      <RB z={d / 2 - 0.22} cy={h + 0.03} w={w * 0.6} d={0.22} h={0.06} radius={0.02} color="#ffffff" />
    </group>
  );
}

/** 파티션 벽: 앞면(+z)에 이미지 > 로고·글자 > 단색 */
function Partition({ it, w, d, h }: P) {
  const img = useCoverTexture(it.image, (w - 0.04) / (h - 0.04));
  const showText = !img && (!!it.text || !!it.logo);
  const txt = useMemo(
    () => (showText ? textTexture({ style: 'sign', text: it.text || ' ', sub: it.sub || undefined, bg: it.color, fg: it.textColor ?? '#7a5b3c', aspect: (w - 0.04) / (h * 0.42), logo: it.logo, font: it.font, logoScale: 0.5 }) : null),
    [showText, it.text, it.sub, it.color, it.textColor, w, h, it.logo, it.font],
  );
  return (
    <group>
      <B w={w} d={d} y0={0} y1={h} color={it.color} r={0.8} />
      <B w={w + 0.01} d={d + 0.01} y0={0} y1={0.06} color="#5b4632" r={0.6} />
      {img && (
        <mesh position={[0, h / 2, d / 2 + 0.002]}>
          <planeGeometry args={[w - 0.04, h - 0.04]} />
          <meshStandardMaterial map={img} roughness={0.6} />
        </mesh>
      )}
      {txt && (
        <mesh position={[0, h * 0.62, d / 2 + 0.002]}>
          <planeGeometry args={[w - 0.04, h * 0.42]} />
          <meshStandardMaterial map={txt} roughness={0.7} />
        </mesh>
      )}
    </group>
  );
}

/** 로고월: 벽에서 살짝 띄운 판 + 뒤에서 새어 나오는 간접조명 */
function LogoWall({ it, w, d, h, night }: P) {
  const img = useCoverTexture(it.image, w / h);
  const txt = useMemo(
    () => textTexture({ style: 'sign', text: it.text || ' ', sub: it.sub || undefined, bg: it.color, fg: it.textColor ?? '#1d1e20', aspect: w / h, logo: it.logo, font: it.font, logoScale: 0.5 }),
    [it.text, it.sub, it.color, it.textColor, w, h, it.logo, it.font],
  );
  const on = it.on !== false;
  const glow = it.lightColor ?? '#fff1d6';
  return (
    <group>
      {on && (
        <mesh position={[0, h / 2, -d / 2 + 0.003]}>
          <planeGeometry args={[w + 0.16, h + 0.16]} />
          <meshBasicMaterial color={glow} toneMapped={false} transparent opacity={night ? 0.9 : 0.45} />
        </mesh>
      )}
      <B w={w} d={d * 0.6} y0={0} y1={h} color={it.color} r={0.5} />
      <mesh position={[0, h / 2, d * 0.3 + 0.002]}>
        <planeGeometry args={[w, h]} />
        <meshStandardMaterial map={img ?? txt} roughness={0.45} />
      </mesh>
      {on && night && <pointLight position={[0, h / 2, 0.5]} intensity={1.2} distance={3} decay={1.6} color={glow} />}
    </group>
  );
}

const MODELS: Record<Item['kind'], (p: P) => ReactNode> = {
  station: Station,
  shampoo: Shampoo,
  trolley: Trolley,
  sofa: Sofa,
  counter: Counter,
  display: Display,
  plant: Plant,
  poster: Poster,
  sheet: Sheet,
  xbanner: XBanner,
  wallShelf: WallShelf,
  cube: Cube,
  ledPanel: LedPanel,
  ledStand: LedStand,
  neon: Neon,
  rail: Rail,
  ledLine: LedLine,
  pendant: Pendant,
  sign: Sign,
  projSign: ProjSign,
  zone: Zone,
  spaBed: SpaBed,
  partition: Partition,
  logoWall: LogoWall,
};

export function ItemModel({ it, night }: { it: Item; night: boolean }) {
  const Comp = MODELS[it.kind];
  return <Comp it={it} w={it.size.w} d={it.size.d} h={it.size.h} night={night} />;
}
