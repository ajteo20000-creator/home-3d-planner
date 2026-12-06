// 벽 한 면을 문·창 구멍을 피해 여러 개의 박스로 나눈다.
// u = 벽 길이 방향 좌표(0 ~ length), y = 높이

export interface WallHole {
  from: number;
  to: number;
  bottom: number;
  top: number;
}

export interface WallPiece {
  u0: number;
  u1: number;
  y0: number;
  y1: number;
}

const EPS = 1e-6;

export function wallPieces(length: number, height: number, holes: WallHole[]): WallPiece[] {
  // 벽 범위 밖으로 나간 구멍은 잘라 내고, 겹치지 않게 정렬
  const hs = holes
    .map((h) => ({
      from: Math.max(0, h.from),
      to: Math.min(length, h.to),
      bottom: Math.max(0, h.bottom),
      top: Math.min(height, h.top),
    }))
    .filter((h) => h.to - h.from > EPS && h.top - h.bottom > EPS)
    .sort((a, b) => a.from - b.from);

  const pieces: WallPiece[] = [];
  let cursor = 0;
  for (const h of hs) {
    const from = Math.max(h.from, cursor);
    if (from - cursor > EPS) pieces.push({ u0: cursor, u1: from, y0: 0, y1: height });
    if (h.to - from > EPS) {
      if (h.bottom > EPS) pieces.push({ u0: from, u1: h.to, y0: 0, y1: h.bottom });
      if (height - h.top > EPS) pieces.push({ u0: from, u1: h.to, y0: h.top, y1: height });
    }
    cursor = Math.max(cursor, h.to);
  }
  if (length - cursor > EPS) pieces.push({ u0: cursor, u1: length, y0: 0, y1: height });
  return pieces;
}
