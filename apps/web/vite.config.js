import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'API_PROXY_');
  const proxy = { '/api': env.API_PROXY_TARGET || 'http://127.0.0.1:3001' };
  const headers = {
    'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
    'Referrer-Policy': 'no-referrer-when-downgrade',
  };
  return {
    plugins: [react()],
    server: { host: 'localhost', port: 5173, strictPort: true, proxy, headers },
    preview: { host: 'localhost', port: 5173, strictPort: true, proxy, headers },
  };
});
