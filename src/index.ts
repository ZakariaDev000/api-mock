#!/usr/bin/env node

import * as fs from 'fs';
import * as path from 'path';
import { startServer } from './server';

const VERSION = '1.0.0';

interface CliArgs {
  file: string | null;
  port: number;
  delay: number;
  cors: boolean;
  watch: boolean;
  init: boolean;
  help: boolean;
  version: boolean;
}

const SAMPLE_CONFIG = {
  routes: [
    {
      method: 'GET',
      path: '/api/users',
      status: 200,
      body: [
        { id: 1, name: 'Alice', email: 'alice@test.com' },
        { id: 2, name: 'Bob', email: 'bob@test.com' }
      ]
    },
    {
      method: 'GET',
      path: '/api/users/:id',
      status: 200,
      body: { id: ':id', name: 'User :id', email: 'user:id@test.com' }
    },
    {
      method: 'POST',
      path: '/api/users',
      status: 201,
      body: { id: '{{random.id}}', message: 'User created' }
    },
    {
      method: 'DELETE',
      path: '/api/users/:id',
      status: 204
    },
    {
      method: 'GET',
      path: '/api/products',
      status: 200,
      headers: { 'X-Total-Count': '42' },
      body: [
        { id: 1, name: 'Widget', price: 9.99 }
      ]
    }
  ]
};

function parseArgs(argv: string[]): CliArgs {
  const args: CliArgs = {
    file: null,
    port: 3456,
    delay: 0,
    cors: true,
    watch: false,
    init: false,
    help: false,
    version: false
  };

  let i = 2; // skip node + script
  while (i < argv.length) {
    const arg = argv[i];
    switch (arg) {
      case '--file':
      case '-f':
        args.file = argv[++i] || null;
        break;
      case '--port':
      case '-p':
        args.port = parseInt(argv[++i], 10) || 3456;
        break;
      case '--delay':
      case '-d':
        args.delay = parseInt(argv[++i], 10) || 0;
        break;
      case '--cors':
        args.cors = true;
        break;
      case '--no-cors':
        args.cors = false;
        break;
      case '--watch':
      case '-w':
        args.watch = true;
        break;
      case '--init':
        args.init = true;
        break;
      case '--help':
      case '-h':
        args.help = true;
        break;
      case '--version':
      case '-v':
        args.version = true;
        break;
      default:
        // If no flag prefix, treat as config file path
        if (!arg.startsWith('-')) {
          args.file = arg;
        }
        break;
    }
    i++;
  }

  return args;
}

function printHelp(): void {
  console.log(`
  api-mock v${VERSION} — Fake REST API server from JSON config

  Usage:
    api-mock                         Start with ./mock.json or ./api-mock.json
    api-mock --file routes.json      Use custom config file
    api-mock --port 4000             Custom port (default: 3456)
    api-mock --delay 500             Artificial delay in ms
    api-mock --cors                  Enable CORS (default: enabled)
    api-mock --no-cors               Disable CORS
    api-mock --watch                 Watch config file for changes
    api-mock --init                  Generate sample mock.json

  Options:
    -f, --file <path>    Config file path
    -p, --port <number>  Server port
    -d, --delay <ms>     Response delay
    -w, --watch          Hot-reload on config change
    -h, --help           Show this help
    -v, --version        Show version
`);
}

function resolveConfigFile(explicit: string | null): string {
  if (explicit) {
    const resolved = path.resolve(explicit);
    if (!fs.existsSync(resolved)) {
      console.error(`  Error: Config file not found: ${resolved}`);
      process.exit(1);
    }
    return resolved;
  }

  // Auto-detect in current working directory
  const candidates = ['mock.json', 'api-mock.json'];
  for (const name of candidates) {
    const candidate = path.resolve(process.cwd(), name);
    if (fs.existsSync(candidate)) return candidate;
  }

  console.error(`  Error: No config file found. Create mock.json or run: api-mock --init`);
  process.exit(1);
}

function handleInit(): void {
  const target = path.resolve(process.cwd(), 'mock.json');
  if (fs.existsSync(target)) {
    console.log(`  mock.json already exists in current directory.`);
    process.exit(0);
  }
  fs.writeFileSync(target, JSON.stringify(SAMPLE_CONFIG, null, 2) + '\n', 'utf-8');
  console.log(`  Created mock.json with sample routes.`);
}

// --- Main ---
const args = parseArgs(process.argv);

if (args.version) {
  console.log(`api-mock v${VERSION}`);
  process.exit(0);
}

if (args.help) {
  printHelp();
  process.exit(0);
}

if (args.init) {
  handleInit();
  process.exit(0);
}

const configFile = resolveConfigFile(args.file);

startServer({
  port: args.port,
  configFile,
  delay: args.delay,
  cors: args.cors,
  watch: args.watch
});
