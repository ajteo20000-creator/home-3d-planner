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
src/lib       floorplanGeometry.ts(파생값·계단·천장고), walls.ts, units.ts, geometry(OBB), levels, placement(스냅), checks, distances
src/scene     Scene(캔버스·조명·카메라), House, Walls(컷어웨이), Loft, Stairs, Fixtures, materials, primitives
src/store     useAppStore.ts(zustand+zundo), persistence.ts(localStorage·마이그레이션)
src/ui        Controls, Plan2D(SVG 2D 평면·치수선·가구), FloorplanEditor, MobileSheet, CatalogPanel, Inspector, ChecksPanel, ItemActions
src/tests     Vitest  ·  e2e/  Playwright
```

## Phase 마무리 루틴 (매 Phase)
1. `npm test` · `npm run build`
2. `npm run e2e` → `screenshots/phase-N/{desktop,mobile}-*.png`를 **직접 열어 보고** 어색한 곳 수정 (콘솔 에러 0개)
3. 커밋 → 짧은 보고 + 사용자가 직접 눌러 볼 체크리스트 5줄 이내

## 진행 상황
- [x] Phase 0 셋업 · [x] Phase 1 집 구조 · [x] Phase 2 가구 배치 · [x] Phase 3 꾸미기
- [ ] 4 판단 도구 · [ ] 5 플랜·공유
- 모바일 탭바: 가구/꾸미기/보기/도면/체크. 플랜 탭은 Phase 5(지금은 '도면' 탭 자리).
- 앱 열기: claude.ai 아티팩트(`npm run build:artifact` → dist-artifact 전체 publish, 상대경로 빌드). main은 Phase 3까지 병합됨(사용자 승인 A).
- GitHub Pages: 저장소 공개 + Pages Source = GitHub Actions 완료(2026-12-08). 주소 https://ajteo20000-creator.github.io/home-3d-planner/ · main 푸시 시 자동 배포. 이 환경에서는 github.io 접속이 막혀 있어 배포 확인은 deployments API로 한다.

## 디자인 톤
- 포인트 컬러 = 딥 세이지 그린 `#2f6b5b`(다크 `#6fbfa9`). 사용자 지시: 회사 브랜드 컬러(레드) 쓰지 말 것. 빨강 `#e5484d`=경고, 노랑=주의, 파랑 `#3b82f6`=정렬 가이드선.
- CSS 변수는 `src/index.css`의 `:root`. 3D 선택 테두리 색은 `scene/Furniture.tsx`의 ACCENT/DANGER.

## 가구 배치 규칙 (Phase 2)
- 카탈로그 `src/data/catalog.ts`, 모델 `src/scene/furniture/models.tsx`(로컬 좌표: 가운데·바닥 y=0·정면 +z). 회전은 three `rotation.y`와 같은 규칙(`lib/geometry.ts`), SVG에서는 `rotate(-deg)`.
- `lib/levels.ts`: 층별 범위·바닥 높이·천장고·고정물. `hard` 고정물(계단·수납장·보일러·복층 수납·계단 개구부)은 놓을 수 없음 → `nearestPlaceable`로 스냅. 나머지(주방·냉장고·화장실 벽)는 빨강 경고만.
- 드래그는 `beginDrag/dragTo/endDrag`(store) 공용(3D·2D). 드래그 중 zundo 기록 정지 → 끝날 때 한 단계로 기록.
- 검사 `lib/checks.ts`(겹침·벽/고정물 관통·천장 초과), 거리 `lib/distances.ts`, 스냅 `lib/placement.ts`(격자 5cm → 벽 8cm → 다른 가구 모서리 3cm).
- 저장 스키마 v2(`design` 추가). 테스트 훅: `window.__home3d.itemScreen(id)`(Playwright가 3D 가구 화면 좌표를 얻는 용도).
- 헤드리스 Chromium은 소프트웨어 렌더링이라 느림 → e2e는 고정 대기 대신 `expect.poll`로 자동저장을 기다린다.

## 꾸미기 규칙 (Phase 3)
- 데이터 `src/data/presets.ts`(바닥 마감 9종·벽 팔레트·재질 프리셋·스타일 프리셋 5종·kelvinToHex·daylight). 디자인에 `finishes`·`lighting` 추가 → 저장 스키마 v3(`normalizeDesign`이 기본값 채움). 품질 모드는 기기별 설정 `home3d:prefs`.
- 붙이는 방식 `lib/mounts.ts`: floor / surface(중심 아래 가장 높은 바닥 가구 윗면, 러그 제외) / wall(가장 가까운 벽에 등, rot 0·90·180·270, 복층 난간 쪽 제외, 높이 `y` 직접 입력) / ceiling(천장고 − h). 높이는 저장하지 않고 `baseY()`로 매번 계산(벽 부착만 `y` 저장).
- 러그·커튼은 tag `soft` → 겹침 검사·새 가구 피하기에서 제외. 고정물 관통은 높이 범위가 있으면 위아래로 비켜 있을 때 통과.
- 벽에 건 물건은 그 벽이 컷어웨이로 숨겨지면 같이 숨김(`isWallCut`).
- 조명: `scene/Lights.tsx`(햇빛·환경광 세기=시간대, 천장등 3개), 조명 가구는 모델 안에서 pointLight. 켜짐 = `lighting.lights[id] !== false`.
- **사진으로 물건 만들기**(사용자 요청 추가 기능): `lib/photo.ts`가 브라우저에서 축소·단색 배경 flood-fill 제거·잘라내기 → dataURL을 `PlacedItem.photo`에 저장. 모양 cutout(세운 사진)/box(앞면에 사진). 링크 자동 수집은 서버가 없어 불가(사진 저장 후 업로드/붙여넣기).

## 미용실 3D 시안 (별도 앱, `/salon/`)
- 회사(Rray) 업무용: 1인샵·소형 미용실에 시트지·홍보물·간판·데미지닥터 존(레일 LED·큐브 LED·네온)을 배치해 보여 주는 시안 도구. 포인트 컬러 = Rray 브랜드 레드 `#E8002D`(은은하게, `src/salon/salon.css`). 집 앱과 저장 키 분리(`salon3d:v1`).
- 코드 `src/salon/`: data(카탈로그·템플릿·존 세트) · place(붙이는 규칙: floor/wall/ceiling/facade, 검사) · graphics(기본 그래픽·글자 텍스처, 폰트 늦게 오면 다시 그림 → `salon:texture` 이벤트) · models · Scene(유리 파사드·간판 띠·거리·컷어웨이·주간/야간) · store · ui · App.
- 좌표: 원점 = 실내 앞(유리)·x=0 모서리, 앞벽 z=0이 거리 쪽(z<0 바깥). 입구에서 볼 때 x=0 벽이 오른쪽(UI 라벨은 이 기준). 앞 유리 시트지는 바깥을 향해 그림.
- 빌드: 메인 빌드에 함께 포함(`salon/index.html`, Vite multi-page) · 아티팩트용 단독 빌드 `npm run build:salon` → `dist-salon/`.
- 테스트: `src/tests/salon.test.ts`, `e2e/salon.spec.ts` → `screenshots/salon/`. 테스트 훅 `window.__salon.itemScreen(id)`, `window.__salonStore`.
- 브랜드 자료: `salon-brand/`(gitignore — 공개 저장소에 안 올림, 빌드에만 포함). `brand.ts`가 `import.meta.glob`으로 읽고 `brand:<파일>`로 참조, 없으면 `brandOr()`로 기본 그래픽.
- 런칭쇼(2026-12): 기본 템플릿 `launch` = 9×12m **평범한 미용실**(브랜딩 없음). 저장 키 `salon3d:v2`(v1 = 예전 작은 매장).
- **Rray 패키지**(`packages.ts`): facade·counter·launch·damage·spa. `Item.pkg`로 표시, `setPkg()`로 넣고 빼기(카운터 로고·간판 띠 색 patch 포함). 3D 아래 패키지 바(`pkg-*`)·물건 탭(`cat-pkg-*`), 켜면 카메라가 그 존으로 날아감(`useFly` → Scene `Flyer`).
- 새로 생긴 물건은 튀어나오는 효과(`appearAt`, Items가 새 id 감지). 새 종류 spaBed·partition·logoWall, 글자체 `font: 'script'`.
- 발표 모드(`present.ts`): `tourSteps()` 7단계(평범한 매장 → 패키지 5개 하나씩 → 완성). 카메라 도착 1.45초 뒤 `reveal` → 그 패키지 세팅. 저장된 매장은 안 바뀜(`presentView`).
- 걸어보기(`walk.tsx`, 카메라 프리셋 'walk'): 눈높이 1.6m, 드래그 = 둘러보기, 더블클릭/더블탭 = 그 자리로, 방향키·WASD, 휠 = 화각. 도구(액자·시트지·LED·네온·내 사진) 고르고 벽 클릭 → `wallHit()`로 그 벽 그 높이에 붙임. 걸어보기 중 바닥 물건은 끌지 않음.
- 브랜드 톤(`mood.ts`, 사용자 요청 2026-12-10): 기본 '찰랑 톤'(더찰랑 thecharlang.kr 캡처 참고: **아이보리 위주** #f4ecdf·샌드 #d9c4a0·골드 #a8895c, 글자·버튼 딥 포레스트 #1b3a2f, 네온 앰버) / 'Rray 레드'. 사용자 지시: 녹색은 적게, 간판 띠·간판은 보통 건물처럼 **검정**. **가구·벽·바닥은 안 바꿈** — 브랜드 레드 자리만(UI CSS 변수 `:root[data-tone]`·`--pkg-on`·`--hi`, 물건은 `moodItem` remap+`kinds`(존 바닥·돌출 간판 아이보리, 카운터 띠 골드), 간판 띠 `moodShop`, 기본 그래픽은 `setGraphicsTone`이 다시 그림 — 데미지닥터 벽 그래픽은 찰랑 전용 `paintDamageCharlang`). 로고·제품 사진은 그대로. `Project.mood`, 헤더 `mood-toggle`, 매장 탭 `mood-*`.
- 존 배치 규칙: 존 바닥(zone)은 `rot: 180` → 글씨 띠가 입구 쪽. 그 앞 30%는 비우고 물건은 안쪽에. 벽 그래픽 앞에는 진열장·큐브를 두지 않는다(데미지닥터 진열장은 존 바깥 옆).
- 간판(외관 패키지): 'Rray Hair' 워드마크 이미지 `salon-brand/logo-rray-hair.png`(로고의 a·r 글자 + 같은 굵기로 그린 H·i, `scripts/salon-wordmark.py`로 생성, 없으면 로고+글자) + 옆 작은 글자 `Item.small`('알레이') + 서브 '극손상모 복구 특화매장'. 카운터 패키지 = 로고월 대신 복구 안내 포스터 2장(`preset:repairA/B`, `graphics.ts` `REPAIR` — 문구는 사용자 원문, 톤별로 다시 그림). 패키지 디자인을 바꾸면 그 패키지의 `rev`만 올린다(`PackageDef.rev`, 저장본 `pkgRevs`) → 저장된 매장에서 그 패키지만 새로 세팅(다른 패키지의 사용자 수정은 유지). 유리 시트지 = 통창 칸(`glassPanes`)에 꽉(밖에서 왼쪽부터 큰 통창 1~5번 중 2번 BACKBONE·4번 헤드스파 — 사용자 지정, 시트지용 정리본 `*-glass.jpg` = `scripts/salon-clean-posters.py`: 신대방점·수지헤어센스 지움), `Item.see` 비침 정도(기본 5% — 사용자 지정, 시트지 설정 슬라이더).
- **세팅 확인 카드**(발표용, 2026-12-13): 패키지 버튼(왼쪽 카드·아래 바·전체 세팅)을 켤 때는 바로 세팅하지 않고 `askPkg` → `PkgConfirm`(App.tsx)가 화면 가운데 크게 보여 줌 → 카드 한 번 더 누르면(`pkg-confirm`, Enter) 세팅, 바깥/Esc 취소. 끌 때는 바로. store `pressPkg/confirmPkg/cancelPkg`. e2e는 `pkg-confirm`까지 누른다.
- 큐브 LED는 옆 4면만 화면(윗면은 검은 몸체). 런칭 큐브 = DD 4종 정사각본 `product-dd-square.jpg`.
- **LED 영상**: `salon-brand/*.mp4`도 읽음(`brand.ts` type 'video', `isVideo`). `images.ts`가 `THREE.VideoTexture`(음소거·반복·자동재생, 막히면 첫 클릭 때 재생) + `useVideoFrames`로 프레임마다 다시 그림. 큐브·LED 전광판·가로 LED의 이미지 고르기에 'Rray 영상'. 데미지닥터 존 = 큐브 LED(`video-cube-dd.mp4`, 드라이브 행사자료/02_영상 04번) + 가로 LED 스탠드 `ledStand` 128×48cm(`video-wide-repair.mp4`, 09번) 앞줄에서 입구를 바라봄, 벽 그래픽은 그 뒤.
- 제품 사진(드라이브 '제품' 폴더): `product-shining-cc.jpg`(런칭 큐브·샴푸 LED), `banner-bb-professional.jpg`(볼류마이징 오일·케라픽스 미스트 누끼로 만든 X배너, 문구는 임시).
- 성능: 장식 조명(pointLight·spot)은 밤에만, 레일은 스팟 1개, dpr 최대 1.5, ItemNode memo.
