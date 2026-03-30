export interface RouteConfig {
  method: string;
  path: string;
  status: number;
  body?: unknown;
  headers?: Record<string, string>;
}

export interface MockConfig {
  routes: RouteConfig[];
}

export interface MatchResult {
  route: RouteConfig;
  params: Record<string, string>;
}

/**
 * Converts a route path pattern like /api/users/:id into a regex
 * and extracts parameter names.
 */
function compilePath(pattern: string): { regex: RegExp; paramNames: string[] } {
  const paramNames: string[] = [];
  const regexStr = pattern
    .replace(/:(\w+)/g, (_, name: string) => {
      paramNames.push(name);
      return '([^/]+)';
    });
  return {
    regex: new RegExp(`^${regexStr}$`),
    paramNames
  };
}

interface CompiledRoute {
  config: RouteConfig;
  regex: RegExp;
  paramNames: string[];
}

export class Router {
  private compiledRoutes: CompiledRoute[] = [];

  load(config: MockConfig): void {
    this.compiledRoutes = config.routes.map(route => {
      const { regex, paramNames } = compilePath(route.path);
      return { config: route, regex, paramNames };
    });
  }

  match(method: string, pathname: string): MatchResult | null {
    const upperMethod = method.toUpperCase();

    for (const compiled of this.compiledRoutes) {
      if (compiled.config.method.toUpperCase() !== upperMethod) continue;

      const match = pathname.match(compiled.regex);
      if (!match) continue;

      const params: Record<string, string> = {};
      compiled.paramNames.forEach((name, i) => {
        params[name] = decodeURIComponent(match[i + 1]);
      });

      return { route: compiled.config, params };
    }

    return null;
  }

  getRoutes(): RouteConfig[] {
    return this.compiledRoutes.map(c => c.config);
  }
}
