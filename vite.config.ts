import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// GitHub Pages는 https://<user>.github.io/<repo>/ 경로로 열리므로 base를 저장소 이름으로 맞춘다
export default defineConfig({
  base: '/home-3d-planner/',
  plugins: [react(), tailwindcss()],
  // 두 앱: 우리집 3D 꾸미기(/) + 미용실 3D 시안(/salon/)
  build: { rollupOptions: { input: { main: 'index.html', salon: 'salon/index.html' } } },
  test: {
    include: ['src/**/*.test.ts'],
  },
});
