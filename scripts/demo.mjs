// Builds the app and starts it in production mode, with the demo sign-in open.
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

const next = createRequire(import.meta.url).resolve('next/dist/bin/next');
const run = (...args) =>
  spawnSync(process.execPath, [next, ...args], {
    stdio: 'inherit',
    env: { ...process.env, APP_DEMO: '1' },
  });

const build = run('build');
if (build.status !== 0) process.exit(build.status ?? 1);
run('start', ...process.argv.slice(2));
