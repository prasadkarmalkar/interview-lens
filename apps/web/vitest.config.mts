import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tsconfigPaths from 'vite-tsconfig-paths';

export default defineConfig({
  // tsconfigPaths makes the "@/..." imports work, react() compiles JSX.
  plugins: [tsconfigPaths(), react()],
  test: {
    // jsdom is a fake browser (document, window, sessionStorage) that runs in Node.
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
