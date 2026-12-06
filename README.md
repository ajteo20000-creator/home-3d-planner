# 우리집 3D 꾸미기

복층 원룸을 실제 치수로 3D로 만들고 가구 배치·색·조명을 시뮬레이션하는 웹앱.

- 개발 지시서: [docs/SPEC.md](docs/SPEC.md) · 작업 규칙 요약: [CLAUDE.md](CLAUDE.md)
- 평면도 사진: [docs/floorplan.jpg](docs/floorplan.jpg)

## 실행

```
npm install
npm run dev      # 개발 서버 → http://localhost:5173/home-3d-planner/
npm test         # 로직 테스트
npm run build && npm run e2e   # 화면 테스트 + screenshots/
```
