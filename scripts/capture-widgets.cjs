const { spawnSync } = require('node:child_process');
const path = require('node:path');
const electronPath = require('electron');

const root = path.resolve(__dirname, '..');

// Bundle captureWidgets.ts to dist-electron/captureWidgets.cjs
const esbuildRes = spawnSync(
  process.execPath,
  [
    path.join(root, 'node_modules', 'esbuild', 'bin', 'esbuild'),
    path.join(root, 'electron', 'captureWidgets.ts'),
    '--bundle',
    '--platform=node',
    '--format=cjs',
    '--outfile=' + path.join(root, 'dist-electron', 'captureWidgets.cjs'),
    '--external:electron',
  ],
  { cwd: root, stdio: 'inherit' }
);

if (esbuildRes.status !== 0) {
  process.exit(esbuildRes.status ?? 1);
}

const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;

const elecRes = spawnSync(
  electronPath,
  [path.join(root, 'dist-electron', 'captureWidgets.cjs')],
  { cwd: root, stdio: 'inherit', env }
);

process.exit(elecRes.status ?? 0);
