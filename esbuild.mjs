import * as esbuild from 'esbuild';

const production = process.argv.includes('--production');
const watch = process.argv.includes('--watch');

const context = await esbuild.context({
  entryPoints: ['src/extension.ts'],
  outfile: 'dist/extension.js',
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
