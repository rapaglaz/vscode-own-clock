import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import metadata from '../package.json' with { type: 'json' };

const archive = process.argv[2] ?? `${metadata.name}-${metadata.version}.vsix`;
const runtimeFiles = [
  'package.json',
  'dist/extension.js',
  'dist/extension-web.js',
  'images/clock.ttf',
  'images/icon.png',
];
const expected = [
  '[Content_Types].xml',
  'extension.vsixmanifest',
  'extension/LICENSE.txt',
  'extension/THIRD_PARTY_NOTICES.md',
  'extension/changelog.md',
  'extension/readme.md',
  ...runtimeFiles.map(path => `extension/${path}`),
];

execFileSync('unzip', ['-tqq', archive]);
const files = execFileSync('unzip', ['-Z1', archive], { encoding: 'utf8' })
  .replace(/\n$/, '')
  .split('\n');
assert.deepEqual(files.sort(), expected.sort());

// vsce rewrites documentation links. Compare only the manifest and runtime assets byte for byte.
for (const path of runtimeFiles) {
  const packaged = execFileSync('unzip', ['-p', archive, `extension/${path}`]);
  const built = readFileSync(`dist/extension/${path}`);
  assert(packaged.length > 0 && packaged.equals(built), `Empty or mismatched file: ${path}`);
}

console.log(`Verified ${archive} (${files.length} files).`);
