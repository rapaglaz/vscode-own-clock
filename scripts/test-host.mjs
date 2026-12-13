import { resolve } from 'node:path';
import { runTests } from '@vscode/test-electron';
import metadata from '../package.json' with { type: 'json' };

const version = metadata.engines.vscode.slice(1);
await runTests({
  version,
  extensionDevelopmentPath: resolve('dist/extension'),
  extensionTestsPath: resolve('scripts/host-tests.cjs'),
  // Terminals launched by Electron can otherwise start the test host as a Node process.
  extensionTestsEnv: { ELECTRON_RUN_AS_NODE: undefined },
  launchArgs: ['--disable-extensions', '--disable-telemetry'],
});
