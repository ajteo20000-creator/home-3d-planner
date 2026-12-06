# CLAUDE.md — 우리집 3D 꾸미기

복층 원룸을 실제 치수로 3D화하고 가구 배치를 시뮬레이션하는 정적 웹앱. **전체 지시서는 `docs/SPEC.md`** (이 파일은 요약).

## 사용자
- 개발자가 아님 → 기술 용어는 짧게 풀어서, 결정이 필요하면 선택지 2~3개 + 추천안.
- UI 텍스트·코드 주석은 한국어. 화면 치수는 **cm 정수**.
- SPEC에 없는 기능은 만들지 말고 `docs/IDEAS.md`에 "제안"으로 적는다.

## 스택 (고정)
Vite 8 + React 19 + TS · three + @react-three/fiber 9 + drei 10 (R3F 9 ↔ React 19 짝) · zustand 5 + zundo · Tailwind 4 + Radix · Pretendard(npm, self-host) · Vitest + Playwright 1.63(컨테이너 Chromium과 버전 일치) · GitHub Pages(`.github/workflows/deploy.yml`, Vite `base: '/home-3d-planner/'`).
- 외부 API·서버·HDRI·GLB 다운로드 없음. 환경광은 `<Environment>+<Lightformer>`, 텍스처는 캔버스 생성(`scene/materials.ts`).
- 3D 한글 라벨은 drei `<Html>`로(troika `<Text>` 기본 폰트엔 한글 없음).
- `frameloop="demand"`, `preserveDrawingBuffer`, `dpr [1,2]`, 모바일 그림자맵 1024.

## 좌표·도면 규칙
- 내부 단위 m. 원점 = 1층 바닥, 현관 벽(위)과 왼쪽 벽이 만나는 실내 모서리. +X 오른쪽, +Z 안쪽(창), +Y 위.
- 도면 치수는 실내 마감면 기준. 외벽 두께는 바깥쪽으로. **화장실 내벽 두께는 화장실 안쪽으로**(복도 1.38·메인 공간 치수 보존).
- 도면 원본값은 `src/data/floorplan.ts`(`defaultFloorplan`), 파생값은 `src/lib/floorplanGeometry.ts`의 `deriveFloorplan()`에서만 계산. 3D·2D 모두 여기서 읽는다.
- 불확실한 값은 `// ASSUMED` 주석 + `FLOORPLAN_FIELDS`에 `assumed: true` → 도면 설정 패널에 "추정값" 배지. 사용자가 고치면 `confirmed`에 기록되어 배지가 사라짐. 미확인 질문은 `TODO(확인) Qn`.
- 새 도면 필드를 추가하면: `Floorplan` 타입, `defaultFloorplan`, `FLOORPLAN_FIELDS`, 파생값 테스트를 함께 고친다. 저장 형식이 바뀌면 `store/persistence.ts`의 `SCHEMA_VERSION`·`migrate()`를 올린다.

## 현재 가정 (사용자 실측 전, 2026-12 기준)
폭 3.58(1.60+1.38+주방 0.60) · 복층 아래 2.30 / 슬래브 0.20 / 복층 1.10 / 오픈 3.60 · 복층은 1층 앞쪽 위 z 0~2.90 · 계단 z 2.50~4.30, 11단, 현관 쪽으로 오름 → 복층 바닥에 계단 개구부 자동(0.96×0.40) · 창은 안쪽 벽 가운데 2.20×2.40.
건물: 성북구 '시티플레이스' 오피스텔(동선동 일대에 같은 이름 건물 여러 곳. 공개 평면도·층고 자료 없음, 거주 후기상 복층 천장이 낮음).

## 폴더
```
src/data      floorplan.ts (도면 + 설정 패널 필드 정의)
src/lib       floorplanGeometry.ts(파생값·계단·천장고), walls.ts(벽 구멍 분할), units.ts
src/scene     Scene(캔버스·조명·카메라), House, Walls(컷어웨이), Loft, Stairs, Fixtures, materials, primitives
src/store     useAppStore.ts(zustand+zundo), persistence.ts(localStorage·마이그레이션)
src/ui        Controls, Plan2D(SVG 2D 평면·치수선), FloorplanEditor, MobileSheet
src/tests     Vitest  ·  e2e/  Playwright
```

## Phase 마무리 루틴 (매 Phase)
1. `npm test` · `npm run build`
2. `npm run e2e` → `screenshots/phase-N/{desktop,mobile}-*.png`를 **직접 열어 보고** 어색한 곳 수정 (콘솔 에러 0개)
3. 커밋 → 짧은 보고 + 사용자가 직접 눌러 볼 체크리스트 5줄 이내

## 진행 상황
- [x] Phase 0 셋업 · [x] Phase 1 집 구조 (가구 없음)
- [ ] Phase 2 가구 배치 · [ ] 3 꾸미기 · [ ] 4 판단 도구 · [ ] 5 플랜·공유
- 모바일 탭바의 가구/꾸미기/체크 탭은 비활성 자리표시(Phase 2~4에서 연결). 플랜 탭 대신 Phase 1에선 '도면' 탭.
- GitHub Pages: 저장소가 비공개라 Pro 플랜 또는 공개 전환이 필요(사용자 결정 대기).
