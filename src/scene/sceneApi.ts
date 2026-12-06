// 캔버스 밖(UI)에서 3D 장면에 물어볼 때 쓰는 다리: 화면 좌표 → 바닥 좌표
import * as THREE from 'three';

type Fn = (clientX: number, clientY: number, floorY: number) => { x: number; z: number } | null;

export const sceneApi: { screenToFloor: Fn | null; centerToFloor: ((floorY: number) => { x: number; z: number } | null) | null; planToFloor: ((cx: number, cy: number) => { x: number; z: number } | null) | null } = {
  screenToFloor: null,
  centerToFloor: null,
  planToFloor: null,
};

const plane = new THREE.Plane();
const hit = new THREE.Vector3();
const ray = new THREE.Raycaster();

export function rayToFloor(camera: THREE.Camera, ndcX: number, ndcY: number, floorY: number) {
  ray.setFromCamera(new THREE.Vector2(ndcX, ndcY), camera);
  plane.set(new THREE.Vector3(0, 1, 0), -floorY);
  return ray.ray.intersectPlane(plane, hit) ? { x: hit.x, z: hit.z } : null;
}
