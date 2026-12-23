import { copyFile, mkdir, rm, writeFile } from 'node:fs/promises';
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
  'images/readme-hero.png',
  'images/screenshot-status-bar-dark.png',
  'images/screenshot-status-bar-light.png',
];

const extensionFiles = {
  name: 'extension-files',
  setup(build) {
    const watchFiles = [
      'package.json',
      'manifest/contributes.json',
      'manifest/settings.json',
      'src/date-time/time-zone-territories.ts',
      ...assets,
    ].map(path => resolve(path));
    build.onLoad({ filter: /[/\\]src[/\\]extension\.ts$/ }, async () => {
      try {
        const manifest = await createExtensionManifest();
        if (manifest.main !== metadata.main || manifest.browser !== metadata.browser) {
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

const shared = {
  entryPoints: ['src/extension.ts'],
  bundle: true,
  // The extension host loads extensions with require(), so the bundle stays CommonJS.
  format: 'cjs',
  // Provided by the extension host at runtime, there is no package to bundle.
  external: ['vscode'],
  minify: production,
  sourcemap: !production,
  sourcesContent: false,
  logLevel: 'info',
};

// A single build starts empty, so that files of removed entry points do not stay in the package
// folder. Watch keeps the folder, because rebuilds write only the changed files.
if (!watch) {
  await rm(extensionRoot, { recursive: true, force: true });
}

// Only the desktop build writes the shared manifest and assets.
await Promise.all([
  build({
    platform: 'node',
    // Node version of the oldest supported VS Code (engines.vscode ^1.139.0).
    target: 'node24',
    outfile: join(extensionRoot, metadata.main),
    plugins: [extensionFiles],
  }),
  build({
    platform: 'browser',
    target: 'es2022',
    outfile: join(extensionRoot, metadata.browser),
  }),
]);

async function build(options) {
  const config = { ...shared, ...options };
  if (watch) {
    const context = await esbuild.context(config);
    await context.watch();
  } else {
    await esbuild.build(config);
  }
}
