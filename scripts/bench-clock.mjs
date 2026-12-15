import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { compileFunction } from 'node:vm';

const source = await readFile(
  new URL('../dist/extension/dist/extension.js', import.meta.url),
  'utf8',
);
// Inject the host and clock into the production bundle without changing Node globals.
const load = compileFunction(source, [
  'module',
  'require',
  'Date',
  'setTimeout',
  'clearTimeout',
  'console',
]);
const zones = [
  'America/New_York',
  'Asia/Tokyo',
  'Europe/London',
  'Australia/Sydney',
  'Asia/Kolkata',
  'Europe/Berlin',
  'America/Los_Angeles',
  'Pacific/Auckland',
  'Asia/Kathmandu',
  'Africa/Cairo',
];

function measure(seconds, count) {
  const settings = {
    format: seconds ? 'rfc3339' : 'time',
    locale: 'pl-PL',
    timeZone: 'UTC',
    workHours: process.env.OWN_CLOCK_BENCH_WORK_HOURS ?? '',
    timeZones: zones.slice(0, count),
  };
  let now = Date.parse('2026-12-12T08:00:00Z');
  class ClockDate extends Date {
    constructor(...args) {
      super(...(args.length ? args : [now]));
    }
    static now() {
      return now;
    }
  }

  const items = [];
  const noop = () => {};
  const vscode = {
    ConfigurationTarget: { Global: 1, Workspace: 2, WorkspaceFolder: 3 },
    ColorThemeKind: { Light: 1, HighContrast: 3, HighContrastLight: 4 },
    StatusBarAlignment: { Right: 2 },
    ThemeColor: class {},
    MarkdownString: class {
      constructor(value) {
        this.value = value;
      }
    },
    window: {
      createStatusBarItem(alignment, priority) {
        const item = { alignment, priority, show: noop, dispose: noop };
        items.push(item);
        return item;
      },
      activeColorTheme: { kind: 2 },
      onDidChangeActiveColorTheme: noop,
      onDidChangeWindowState: noop,
      onDidChangeActiveTextEditor: noop,
    },
    workspace: {
      getConfiguration: () => ({
        get: key => settings[key],
      }),
      onDidChangeConfiguration: noop,
    },
    commands: { registerCommand: noop, executeCommand: noop },
  };

  let tick;
  const module = {};
  load(
    module,
    id => {
      assert.equal(id, 'vscode');
      return vscode;
    },
    ClockDate,
    callback => {
      tick = callback;
    },
    noop,
    {
      error(message, error) {
        throw new Error(message, { cause: error });
      },
    },
  );
  module.exports.activate({ subscriptions: [], globalState: { get: noop } });
  // The clock, then separator and zone of each additional clock.
  assert.equal(items.length, 2 * count + 1);
  const samples = [];
  const step = seconds ? 1_000 : 60_000;
  const target = seconds ? 3000 : 300;
  for (let i = 0; samples.length < target; i++) {
    now += step;
    const previous = items[0].text;
    const start = performance.now();
    tick();
    const elapsed = performance.now() - start;
    assert.notEqual(items[0].text, previous);
    // Run minute boundaries for realistic cache state, but time them separately.
    if (i >= 100 && (!seconds || now % 60_000 !== 0)) samples.push(elapsed);
  }
  samples.sort((a, b) => a - b);
  const micros = p => (samples[Math.ceil(samples.length * p) - 1] * 1000).toFixed(2);
  return {
    tick: seconds ? 'second' : 'minute',
    extraClocks: count,
    'p50 (µs)': micros(0.5),
    'p95 (µs)': micros(0.95),
    tooltipBytes: items.reduce(
      (sum, item) => sum + Buffer.byteLength(item.tooltip?.value ?? ''),
      0,
    ),
  };
}

console.log(
  `Node ${process.version}, ICU ${process.versions.icu}, ${process.platform} ${process.arch}`,
);
console.table([false, true].flatMap(seconds => [0, 2, 10].map(count => measure(seconds, count))));
