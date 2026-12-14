import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { seedDemoWorkspace } from './db.js';
import { registerMcpEndpoints } from './mcp.js';
import { registerApiRoutes } from './routes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createApp() {
  seedDemoWorkspace();

  const app = express();
  app.set('trust proxy', 1);

  app.use(
    cors({
      origin: true,
      credentials: true,
      exposedHeaders: ['Mcp-Session-Id'],
    })
  );
  app.use(cookieParser());
  app.use(express.json({ limit: '2mb' }));

  registerMcpEndpoints(app);
  registerApiRoutes(app);

  // Serve built frontend in production / standalone mode
  const clientDistCandidates = [
    path.resolve(process.cwd(), 'dist/client'),
    path.resolve(__dirname, '../client'),
  ];
  const clientDist = clientDistCandidates.find((dir) =>
    fs.existsSync(path.join(dir, 'index.html'))
  );

  if (clientDist) {
    app.use(express.static(clientDist));
    app.get('/{*splat}', (req, res, next) => {
      if (
        req.path.startsWith('/api') ||
        req.path.startsWith('/mcp') ||
        req.path.startsWith('/sse') ||
        req.path.startsWith('/messages')
      ) {
        next();
        return;
      }
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }

  return app;
}

const isMainModule =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);

if (isMainModule) {
  const port = Number(process.env.PORT || 3000);
  const app = createApp();
  app.listen(port, '0.0.0.0', () => {
    console.log(`CloseDesk running on http://localhost:${port}`);
    console.log(`MCP Streamable HTTP endpoint: http://localhost:${port}/mcp`);
    console.log(`MCP SSE endpoint: http://localhost:${port}/sse`);
    console.log(`AI inside this app: NONE (0 AI keys, 0 LLM calls)`);
  });
}
