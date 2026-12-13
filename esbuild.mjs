import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import * as esbuild from 'esbuild';
import { createExtensionManifest } from './scripts/extension-manifest.mjs';

const production = process.argv.includes('--production');
const watch = process.argv.includes('--watch');

const extensionRoot = 'dist/extension';
const manifest = await createExtensionManifest();
const assets = [
  '.vscodeignore',
  'README.md',
  'CHANGELOG.md',
  'LICENSE',
  'THIRD_PARTY_NOTICES.md',
  'images/clock.ttf',
  'images/icon.png',
];

await mkdir(join(extensionRoot, 'images'), { recursive: true });
await Promise.all([
  writeFile(join(extensionRoot, 'package.json'), JSON.stringify(manifest, null, 2) + '\n'),
  ...assets.map(path => copyFile(path, join(extensionRoot, path))),
]);

const context = await esbuild.context({
  entryPoints: ['src/extension.ts'],
  outfile: join(extensionRoot, manifest.main),
  bundle: true,
  // The extension host loads extensions with require(), so the bundle stays CommonJS.
  format: 'cjs',
  platform: 'node',
  // Node version of the oldest supported VS Code (engines.vscode ^1.101.0, Electron 35, Node 22.15).
  target: 'node22',
  // Provided by the extension host at runtime, there is no package to bundle.
  external: ['vscode'],
  minify: production,
  sourcemap: !production,
  sourcesContent: false,
  logLevel: 'info',
});

if (watch) {
  await context.watch();
} else {
  await context.rebuild();
  await context.dispose();
}
