import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { WebSocketServer } from 'ws';
import { attachWebSocketServer } from './src/server/multiplayerServer.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

function getLocalLanIps(): string[] {
  const ifaces = os.networkInterfaces();
  const ips: string[] = [];
  for (const entries of Object.values(ifaces)) {
    if (!entries) continue;
    for (const entry of entries) {
      if (entry.family === 'IPv4' && !entry.internal) {
        ips.push(entry.address);
      }
    }
  }
  return Array.from(new Set(ips));
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  const server = http.createServer(app);
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 64 * 1024,
  });
  const roomManager = attachWebSocketServer(wss);

  server.on('upgrade', (request, socket, head) => {
    const pathname = (request.url ?? '/').split('?')[0];
    if (pathname === '/ws') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
      return;
    }
    if (IS_PROD) {
      socket.destroy();
    }
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/network-info', (req, res) => {
    const lanIps = getLocalLanIps();
    const proto = req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http';
    const lanUrls = lanIps.map((ip) => `http://${ip}:${PORT}`);
    res.json({
      port: PORT,
      protocol: proto,
      lanIps,
      lanUrls,
    });
  });

  app.get('/api/rooms/:code', (req, res) => {
    const summary = roomManager.getRoomSummary(req.params.code);
    if (!summary.exists) {
      res.status(404).json(summary);
      return;
    }
    res.json(summary);
  });

  if (IS_PROD) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server },
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  server.listen(PORT, '0.0.0.0', () => {
    const ips = getLocalLanIps();
    console.log(`WASTELAND ZERO server listening on http://0.0.0.0:${PORT}`);
    if (ips.length > 0) {
      console.log(`Same-Wi-Fi LAN endpoints: ${ips.map((ip) => `http://${ip}:${PORT}`).join(', ')}`);
    }
  });
}

startServer().catch((err) => {
  console.error('Failed to start WASTELAND ZERO server:', err);
  process.exit(1);
});
