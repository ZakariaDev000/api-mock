const RESET = '\x1b[0m';
const BOLD = '\x1b[1m';
const DIM = '\x1b[2m';
const GREEN = '\x1b[32m';
const YELLOW = '\x1b[33m';
const RED = '\x1b[31m';
const CYAN = '\x1b[36m';
const WHITE = '\x1b[37m';
const MAGENTA = '\x1b[35m';

function statusColor(status: number): string {
  if (status >= 500) return RED;
  if (status >= 400) return YELLOW;
  return GREEN;
}

function methodColor(method: string): string {
  switch (method.toUpperCase()) {
    case 'GET': return GREEN;
    case 'POST': return CYAN;
    case 'PUT': return YELLOW;
    case 'PATCH': return MAGENTA;
    case 'DELETE': return RED;
    default: return WHITE;
  }
}

export function logRequest(method: string, path: string, status: number, durationMs: number): void {
  const mColor = methodColor(method);
  const sColor = statusColor(status);
  const pad = method.length < 6 ? ' '.repeat(6 - method.length) : '';
  const time = durationMs < 1 ? '<1ms' : `${Math.round(durationMs)}ms`;
  const timestamp = new Date().toLocaleTimeString('en-US', { hour12: false });

  console.log(
    `  ${DIM}${timestamp}${RESET}  ${mColor}${BOLD}${method}${RESET}${pad} ${WHITE}${path}${RESET}  ${sColor}${BOLD}${status}${RESET}  ${DIM}${time}${RESET}`
  );
}

export interface RouteInfo {
  method: string;
  path: string;
  status: number;
}

export function logStartup(port: number, routes: RouteInfo[], configFile: string): void {
  console.log('');
  console.log(`  ${BOLD}api-mock${RESET} ${DIM}v1.0.0${RESET} running on ${CYAN}${BOLD}http://localhost:${port}${RESET}`);
  console.log('');

  if (routes.length === 0) {
    console.log(`  ${YELLOW}No routes loaded.${RESET}`);
    console.log('');
    return;
  }

  // Calculate column widths
  const methodWidth = Math.max(6, ...routes.map(r => r.method.length));
  const pathWidth = Math.max(4, ...routes.map(r => r.path.length));

  const header = `  ${BOLD}${'METHOD'.padEnd(methodWidth)}  ${'PATH'.padEnd(pathWidth)}  STATUS${RESET}`;
  console.log(header);

  for (const route of routes) {
    const mColor = methodColor(route.method);
    console.log(
      `  ${mColor}${route.method.padEnd(methodWidth)}${RESET}  ${WHITE}${route.path.padEnd(pathWidth)}${RESET}  ${DIM}${route.status}${RESET}`
    );
  }

  console.log('');
  console.log(`  ${DIM}${routes.length} route${routes.length !== 1 ? 's' : ''} loaded from ${configFile}${RESET}`);
  console.log('');
}

export function logReload(configFile: string, routeCount: number): void {
  console.log(`  ${MAGENTA}${BOLD}[reload]${RESET} ${DIM}${configFile} changed — ${routeCount} routes reloaded${RESET}`);
}

export function logError(message: string): void {
  console.error(`  ${RED}${BOLD}[error]${RESET} ${message}`);
}

export function logInfo(message: string): void {
  console.log(`  ${DIM}[info]${RESET} ${message}`);
}
