// 카탈로그에서 가구 추가: 화면 가운데(또는 드롭한 위치)의 바닥에 놓는다
import type { ItemPhoto, PlacedItem } from '../data/design';
import { deriveFloorplan } from '../lib/floorplanGeometry';
import { sceneApi } from '../scene/sceneApi';
import { useAppStore } from '../store/useAppStore';

export function addAtView(catalogId: string, custom?: { name: string; size: PlacedItem['size']; photo?: ItemPhoto }, client?: { x: number; y: number }) {
  const s = useAppStore.getState();
  const level = s.levelView === 'loft' ? 'loft' : 'ground';
  const d = deriveFloorplan(s.floorplan);
  const floorY = level === 'loft' ? d.loftFloorY : 0;
  let p: { x: number; z: number } | null = null;
  if (s.viewMode === '3d') p = client ? sceneApi.screenToFloor?.(client.x, client.y, floorY) ?? null : sceneApi.centerToFloor?.(floorY) ?? null;
  else if (client) p = sceneApi.planToFloor?.(client.x, client.y) ?? null;
  return s.addItem(catalogId, p ? { ...p, level } : { level }, custom);
}
