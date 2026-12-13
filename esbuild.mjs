import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import * as esbuild from 'esbuild';
import metadata from './package.json' with { type: 'json' };
import { createExtensionManifest } from './scripts/extension-manifest.mjs';

const production = process.argv.includes('--production');
const watch = process.argv.includes('--watch');

const extensionRoot = 'dist/extension';
const assets = [
  '.vscodeignore',
  'README.md',
  'CHANGELOG.md',
  'LICENSE',
  'THIRD_PARTY_NOTICES.md',
  'images/clock.ttf',
  'images/icon.png',
  'images/screenshot-clock.png',
  'images/screenshot-clock-icon.png',
  'images/screenshot-time-zones.png',
];

const extensionFiles = {
  name: 'extension-files',
  setup(build) {
    const watchFiles = [
      'package.json',
      'manifest/settings.json',
      'src/date-time/time-zone-territories.ts',
      ...assets,
    ].map(path => resolve(path));
    build.onLoad({ filter: /[/\\]src[/\\]extension\.ts$/ }, async () => {
      try {
        const manifest = await createExtensionManifest();
        if (manifest.main !== metadata.main) {
          throw new Error('Restart watch after changing the extension entry point.');
        }
        await mkdir(join(extensionRoot, 'images'), { recursive: true });
        await Promise.all([
          writeFile(join(extensionRoot, 'package.json'), JSON.stringify(manifest, null, 2) + '\n'),
          ...assets.map(path => copyFile(path, join(extensionRoot, path))),
        ]);
        // Let esbuild load the TypeScript entry point with its default loader.
        return { watchFiles };
      } catch (error) {
        // Keep watching even when a file is temporarily invalid or missing during a save.
        return { watchFiles, errors: [{ text: error.message }] };
      }
    });
  },
};

const context = await esbuild.context({
  entryPoints: ['src/extension.ts'],
  outfile: join(extensionRoot, metadata.main),
  plugins: [extensionFiles],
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
