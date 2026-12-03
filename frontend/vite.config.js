import { defineConfig, createLogger } from 'vite';
import react from '@vitejs/plugin-react';

const BACKEND_TARGET = process.env.VITE_BACKEND_URL || 'http://127.0.0.1:5000';

const logger = createLogger();
const baseLoggerError = logger.error.bind(logger);
logger.error = (msg, options) => {
  const errCode = options?.error?.code;
  const text = String(msg || '');
  const isTransientWsProxyNoise =
    (text.includes('ws proxy error:') || text.includes('ws proxy socket error:')) &&
    (errCode === 'ECONNRESET' ||
      errCode === 'ECONNABORTED' ||
      errCode === 'EPIPE' ||
      errCode === 'ECONNREFUSED' ||
      text.includes('ECONNRESET') ||
      text.includes('ECONNABORTED') ||
      text.includes('ECONNREFUSED'));

  if (isTransientWsProxyNoise) {
    return;
  }
  baseLoggerError(msg, options);
};

function configureProxy(proxy) {
  proxy.on('error', (err, _req, res) => {
    const code = err?.code;
    if (code === 'ECONNRESET' || code === 'ECONNABORTED' || code === 'EPIPE') {
      return;
    }
    if (code === 'ECONNREFUSED') {
      if (res && !res.headersSent && typeof res.writeHead === 'function') {
        res.writeHead(503, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, message: 'Backend API server is unavailable or restarting.' }));
      }
      return;
    }
    console.warn(`[vite proxy] ${err?.message || 'Proxy error'}`);
  });

  proxy.on('proxyReqWs', (_proxyReq, _req, socket) => {
    socket.on('error', () => {
      // Ignore client/upstream WebSocket resets during reloads or server restarts
    });
  });
}

export default defineConfig({
  customLogger: logger,
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: BACKEND_TARGET,
        changeOrigin: true,
        configure: configureProxy,
      },
      '/socket.io': {
        target: BACKEND_TARGET,
        changeOrigin: true,
        ws: true,
        configure: configureProxy,
      }
    }
  }
});
