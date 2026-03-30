import * as http from 'http';
import { Router, MockConfig, RouteConfig } from './router';
import { applyTemplates } from './template';
import { logRequest, logStartup, logReload, logError, logInfo, RouteInfo } from './logger';
import { watchFile } from './watcher';
import * as fs from 'fs';
import * as path from 'path';

export interface ServerOptions {
  port: number;
  configFile: string;
  delay: number;
  cors: boolean;
  watch: boolean;
}

function readBody(req: http.IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf-8')));
    req.on('error', reject);
  });
}

function loadConfig(filePath: string): MockConfig {
  const resolved = path.resolve(filePath);
  const raw = fs.readFileSync(resolved, 'utf-8');
  const config = JSON.parse(raw) as MockConfig;
  if (!config.routes || !Array.isArray(config.routes)) {
    throw new Error('Config file must contain a "routes" array');
  }
  return config;
}

function setCorsHeaders(res: http.ServerResponse): void {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
  res.setHeader('Access-Control-Max-Age', '86400');
}

function buildAvailableRoutesList(routes: RouteConfig[]): string {
  return routes
    .map(r => `  ${r.method.padEnd(8)} ${r.path}`)
    .join('\n');
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export function startServer(options: ServerOptions): void {
  const { port, configFile, delay, cors, watch } = options;
  const router = new Router();

  // Load initial config
  let config: MockConfig;
  try {
    config = loadConfig(configFile);
    router.load(config);
  } catch (err) {
    logError(`Failed to load config: ${(err as Error).message}`);
    process.exit(1);
  }

  const server = http.createServer(async (req, res) => {
    const startTime = Date.now();
    const method = (req.method || 'GET').toUpperCase();
    const reqUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = reqUrl.pathname || '/';
    const query: Record<string, string> = {};
    reqUrl.searchParams.forEach((value, key) => { query[key] = value; });

    // CORS headers
    if (cors) setCorsHeaders(res);

    // Handle preflight
    if (method === 'OPTIONS' && cors) {
      res.writeHead(204);
      res.end();
      logRequest(method, pathname, 204, Date.now() - startTime);
      return;
    }

    // Artificial delay
    if (delay > 0) await sleep(delay);

    // Parse request body for POST/PUT/PATCH
    let _requestBody: unknown = null;
    if (['POST', 'PUT', 'PATCH'].includes(method)) {
      try {
        const raw = await readBody(req);
        if (raw) _requestBody = JSON.parse(raw);
      } catch {
        // Not valid JSON — that's OK
      }
    }

    // Match route
    const match = router.match(method, pathname);

    if (!match) {
      const status = 404;
      const body = {
        error: 'Not Found',
        message: `No route matches ${method} ${pathname}`,
        availableRoutes: router.getRoutes().map(r => ({ method: r.method, path: r.path }))
      };
      res.setHeader('Content-Type', 'application/json');
      res.writeHead(status);
      res.end(JSON.stringify(body, null, 2));
      logRequest(method, pathname, status, Date.now() - startTime);
      return;
    }

    const { route, params } = match;

    // Set custom headers
    if (route.headers) {
      for (const [key, value] of Object.entries(route.headers)) {
        res.setHeader(key, value);
      }
    }

    // Build response body
    if (route.body !== undefined && route.body !== null) {
      const processed = applyTemplates(
        JSON.parse(JSON.stringify(route.body)),
        params,
        query
      );
      res.setHeader('Content-Type', 'application/json');
      res.writeHead(route.status);
      res.end(JSON.stringify(processed, null, 2));
    } else {
      res.writeHead(route.status);
      res.end();
    }

    logRequest(method, pathname, route.status, Date.now() - startTime);
  });

  // Watch mode
  if (watch) {
    watchFile(configFile, () => {
      try {
        const newConfig = loadConfig(configFile);
        router.load(newConfig);
        config = newConfig;
        logReload(configFile, newConfig.routes.length);
      } catch (err) {
        logError(`Reload failed: ${(err as Error).message}`);
      }
    });
    logInfo(`Watching ${configFile} for changes`);
  }

  server.listen(port, () => {
    const routeInfos: RouteInfo[] = config.routes.map(r => ({
      method: r.method,
      path: r.path,
      status: r.status
    }));
    logStartup(port, routeInfos, path.basename(configFile));
  });

  server.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EADDRINUSE') {
      logError(`Port ${port} is already in use`);
    } else {
      logError(err.message);
    }
    process.exit(1);
  });
}
