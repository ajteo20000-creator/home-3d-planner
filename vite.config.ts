import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// GitHub Pages는 https://<user>.github.io/<repo>/ 경로로 열리므로 base를 저장소 이름으로 맞춘다
export default defineConfig({
  base: '/home-3d-planner/',
  plugins: [react(), tailwindcss()],
  test: {
    include: ['src/**/*.test.ts'],
  },
});
