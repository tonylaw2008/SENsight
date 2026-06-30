/**
 * Dev runner: keeps Vite + API server alive (fixes Windows/concurrently early API exit).
 */
import { spawn } from 'child_process';

const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';

function spawnProc(label, command, args) {
  const child = spawn(command, args, {
    stdio: 'inherit',
    shell: isWin,
    env: process.env,
  });
  child.on('exit', (code, signal) => {
    console.log(`[dev] ${label} exited (code=${code ?? 'null'}, signal=${signal ?? 'null'})`);
  });
  return child;
}

const vite = spawnProc('vite', npmCmd, ['exec', 'vite']);
const api = spawnProc('api', 'node', ['server.js']);

function shutdown() {
  vite.kill('SIGTERM');
  api.kill('SIGTERM');
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

// Parent stays alive until both children stop
vite.on('exit', () => {
  if (api.exitCode === null) api.kill('SIGTERM');
});
api.on('exit', () => {
  if (vite.exitCode === null) vite.kill('SIGTERM');
});
