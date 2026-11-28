import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // どの場所(サブフォルダ)に置いても動くように、相対パスで書き出す
  base: './',
  plugins: [react()],
  test: {
    include: ['tests/**/*.test.ts'],
  },
});
