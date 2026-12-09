// 미용실 3D 시안만 따로 빌드 (claude.ai 아티팩트용, 상대 경로)
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  root: 'salon',
  base: './',
  plugins: [react(), tailwindcss()],
  build: { outDir: '../dist-salon', emptyOutDir: true },
});
