import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { InputBoxValidationSeverity, type Command, type ExtensionContext } from 'vscode';
import { activate } from './extension';
import * as dateTime from './date-time/format';
import { getFormatter } from './date-time/formatter-cache';

const tooltipOnly = (...names: string[]) =>
  names.map(timeZone => ({ timeZone, showInStatusBar: false }));

const vscode = vi.hoisted(() => ({
  items: vi.fn(),
  commands: new Map<string, (args?: unknown) => Promise<void>>(),
  executeCommand: vi.fn(),
  getState: vi.fn(),
  updateState: vi.fn(),
  writeText: vi.fn(),
  setStatusBarMessage: vi.fn(),
  showWarningMessage: vi.fn(),
  showInformationMessage: vi.fn(),
  showQuickPick: vi.fn(),
  showInputBox: vi.fn(),
  createInputBox: vi.fn(),
  edit: vi.fn(),
  replace: vi.fn(),
  getConfiguration: vi.fn(),
  getWorkspaceFolder: vi.fn(),
  documentUri: vi.fn(),
  selectedText: vi.fn(),
  onDidChangeActiveTextEditor: vi.fn(),
  onDidChangeConfiguration: vi.fn(),
  onDidChangeWindowState: vi.fn(),
  onDidChangeActiveColorTheme: vi.fn(),
  activeColorTheme: { kind: 2 },
}));

vi.mock('vscode', () => ({
  InputBoxValidationSeverity: { Info: 1, Error: 3 },
  ConfigurationTarget: { Global: 1, Workspace: 2, WorkspaceFolder: 3 },
  QuickPickItemKind: { Separator: -1 },
  ColorThemeKind: { Light: 1, Dark: 2, HighContrast: 3, HighContrastLight: 4 },
  StatusBarAlignment: { Left: 1, Right: 2 },
  ThemeColor: class {
    constructor(readonly id: string) {}
  },
  MarkdownString: class {
    constructor(readonly value: string) {}
  },
  env: { clipboard: { writeText: vscode.writeText } },
  window: {
    setStatusBarMessage: vscode.setStatusBarMessage,
    showWarningMessage: vscode.showWarningMessage,
    showInformationMessage: vscode.showInformationMessage,
    showQuickPick: vscode.showQuickPick,
    showInputBox: vscode.showInputBox,
    createInputBox: vscode.createInputBox,
    onDidChangeActiveTextEditor: vscode.onDidChangeActiveTextEditor,
    activeTextEditor: {
      document: {
        get uri() {
          return vscode.documentUri();
        },
        getText: vscode.selectedText,
      },
      selections: [{ index: 0 }, { index: 1 }],
      edit: vscode.edit,
    },
    createStatusBarItem: vscode.items,
    onDidChangeWindowState: vscode.onDidChangeWindowState,
    onDidChangeActiveColorTheme: vscode.onDidChangeActiveColorTheme,
    activeColorTheme: vscode.activeColorTheme,
  },
  workspace: {
    getConfiguration: vscode.getConfiguration,
    getWorkspaceFolder: vscode.getWorkspaceFolder,
    onDidChangeConfiguration: vscode.onDidChangeConfiguration,
  },
  commands: {
    registerCommand: (id: string, handler: (args?: unknown) => Promise<void>) => {
      vscode.commands.set(id, handler);
      return { dispose: () => vscode.commands.delete(id) };
    },
    executeCommand: vscode.executeCommand,
  },
}));

function statusBarItem(alignment: number, priority: number) {
  const setText = vi.fn<(text: string) => void>();
  const setTooltip = vi.fn<(tooltip: { value: string }) => void>();
  const setAccessibility = vi.fn<(information: { label: string }) => void>();
  return {
    name: undefined as string | undefined,
    command: undefined as string | Command | undefined,
    alignment,
    priority,
    setText,
    setTooltip,
    setAccessibility,
    set text(value: string) {
      setText(value);
    },
    set tooltip(value: { value: string }) {
      setTooltip(value);
    },
    set accessibilityInformation(value: { label: string }) {
      setAccessibility(value);
    },
    dispose: vi.fn(),
    hide: vi.fn(),
    show: vi.fn(),
  };
}

/** Most tests need no separators, so a missing setting means an empty one here. */
function startClock(
  settings: Record<string, unknown>,
  subscriptions: ExtensionContext['subscriptions'] = [],
) {
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
  vi.setSystemTime(new Date('2026-12-12T14:59:58Z'));
  const items: ReturnType<typeof statusBarItem>[] = [];
  vscode.items.mockImplementation((alignment: number, priority: number) => {
    const item = statusBarItem(alignment, priority);
    items.push(item);
    return item;
  });
  vscode.getConfiguration.mockReturnValue({
    get: (name: string) =>
      name === 'statusBarTimeZoneSeparator' && !(name in settings) ? '' : settings[name],
  });
  vscode.edit.mockImplementation(async callback => {
    callback({ replace: vscode.replace });
    return true;
  });
  vscode.onDidChangeConfiguration.mockReturnValue({ dispose: vi.fn() });
  vscode.onDidChangeActiveTextEditor.mockReturnValue({ dispose: vi.fn() });
  vscode.onDidChangeWindowState.mockReturnValue({ dispose: vi.fn() });
  vscode.onDidChangeActiveColorTheme.mockReturnValue({ dispose: vi.fn() });
  const globalState = { get: vscode.getState, update: vscode.updateState };
  activate({ subscriptions, globalState } as unknown as ExtensionContext);
  return items;
}

afterEach(() => {
  vscode.commands.clear();
  vscode.activeColorTheme.kind = 2;
  vi.unstubAllEnvs();
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe('copy and insert commands', () => {
  it.each(['copy', 'insert'])('uses the clicked zone for %s across midnight', async clickAction => {
    const [, zone] = startClock({
      timeZone: 'UTC',
      format: 'HH:mm',
      copyFormat: 'DD HH:mm',
      timeZones: [{ timeZone: 'Asia/Tokyo', format: 'HH' }],
      statusBarTimeZoneSeparator: '',
      clickAction,
    });
    vi.advanceTimersByTime(2000);
    const command = zone?.command;
    if (!command || typeof command === 'string') throw new Error('Missing zone command');
    expect(command.command).toBe('ownClock.' + clickAction);
    if (clickAction === 'copy') {
      await vscode.commands.get(command.command)?.(command.arguments?.[0]);
      expect(vscode.writeText).toHaveBeenCalledWith('13 00:00');
      await vscode.commands.get('ownClock.copy')?.();
      expect(vscode.writeText).toHaveBeenLastCalledWith('12 15:00');
    } else {
      vscode.showQuickPick.mockResolvedValueOnce({ custom: true });
      vscode.showInputBox.mockResolvedValueOnce('DD HH:mm');
      await vscode.commands.get(command.command)?.(command.arguments?.[0]);
      expect(vscode.showQuickPick.mock.lastCall?.[0][1].label).toBe('00:00');
      expect(vscode.showInputBox.mock.lastCall?.[0].validateInput('DD HH:mm').message).toBe(
        'Preview: 13 00:00',
      );
      expect(vscode.replace).toHaveBeenCalledWith({ index: 0 }, '13 00:00');
    }
  });

  it.each(['copy', 'insert', 'none'])(
    'copies a tooltip-only zone with clickAction %s',
    async clickAction => {
      const [main] = startClock({
        timeZone: 'UTC',
        timeZones: [{ timeZone: 'Asia/Tokyo', showInStatusBar: false, copyFormat: 'DD HH:mm' }],
        clickAction,
        copyFormat: 'HH',
      });
      const tooltip = main?.setTooltip.mock.lastCall?.[0];
      expect(tooltip).toMatchObject({
        isTrusted: { enabledCommands: ['ownClock.copy'] },
        supportHtml: true,
      });
      const args = tooltip?.value.match(
        /href="command:ownClock\.copy\?([^"]+)" title="Copy time">Tokyo<\/a>/,
      )?.[1];
      if (!args) throw new Error('Missing Tokyo copy link');
      const [arg] = JSON.parse(decodeURIComponent(args));
      expect(arg).toEqual({ timeZone: 'Asia/Tokyo' });
      vi.advanceTimersByTime(2000);
      await vscode.commands.get('ownClock.copy')?.(arg);
      expect(vscode.writeText).toHaveBeenCalledWith('13 00:00');
    },
  );

  it.each([
    [' HH:mm:ss ', 'DD', '23:59:58'],
    ['  ', 'DD', '12'],
    ['', '', '23:59'],
  ])(
    'copies from a status bar zone with format %j and global fallback %j',
    async (zoneFormat, copyFormat, expected) => {
      const [, item] = startClock({
        timeZone: 'UTC',
        format: 'HH:mm',
        copyFormat,
        timeZones: [{ timeZone: 'Asia/Tokyo', format: 'HH', copyFormat: zoneFormat }],
      });
      const command = item?.command;
      if (!command || typeof command === 'string') throw new Error('Missing zone command');
      await vscode.commands.get(command.command)?.(command.arguments?.[0]);
      expect(vscode.writeText).toHaveBeenCalledWith(expected);
    },
  );

  it('keeps the main clock format and hides a duplicate zone and its separator', async () => {
    const [, separator, zone] = startClock({
      timeZone: 'America/New_York',
      copyFormat: 'HH:mm',
      statusBarTimeZoneSeparator: '|',
      timeZones: [{ timeZone: 'US/Eastern', copyFormat: 'HH' }],
    });
    expect(separator?.show).not.toHaveBeenCalled();
    expect(zone?.show).not.toHaveBeenCalled();
    await vscode.commands.get('ownClock.copy')?.({ timeZone: 'America/New_York' });
    expect(vscode.writeText).toHaveBeenCalledWith('09:59');
  });

  it('accepts independent zone and format arguments without changing the configured zone', async () => {
    startClock({ timeZone: 'Asia/Tokyo', format: 'HH:mm' });
    await vscode.commands.get('ownClock.copy')?.({ timeZone: 'UTC' });
    expect(vscode.writeText).toHaveBeenCalledWith('14:59');
    await vscode.commands.get('ownClock.insert')?.({ timeZone: 'UTC', format: 'HH' });
    expect(vscode.replace).toHaveBeenCalledWith({ index: 0 }, '14');
    expect(vscode.showQuickPick).not.toHaveBeenCalled();
    await vscode.commands.get('ownClock.copy')?.({ timeZone: 'invalid', format: 'HH' });
    expect(vscode.writeText).toHaveBeenLastCalledWith('23');
  });

  it.each(['[]', '[ ]'])(
    'keeps the clipboard when copy format %s produces no text',
    async copyFormat => {
      startClock({ copyFormat });
      await vscode.commands.get('ownClock.copy')?.();
      expect(vscode.writeText).not.toHaveBeenCalled();
      expect(vscode.setStatusBarMessage).not.toHaveBeenCalled();
      expect(vscode.showWarningMessage).toHaveBeenCalledOnce();
    },
  );

  it.each([
    ['argument', '[]'],
    ['picker', '[]'],
    ['argument', '[ ] [ ]'],
  ])('keeps selections for empty output from the %s with %s', async (source, format) => {
    startClock({ insertFormats: [format] });
    const args = { format };
    if (source === 'picker') {
      vscode.showQuickPick.mockResolvedValueOnce(args);
    }
    await vscode.commands.get('ownClock.insert')?.(source === 'argument' ? args : undefined);
    expect(vscode.edit).not.toHaveBeenCalled();
    expect(vscode.showWarningMessage).toHaveBeenCalledOnce();
  });

  it('rejects custom formats with an empty preview before saving', async () => {
    startClock({});
    vscode.showQuickPick.mockResolvedValueOnce({ custom: true });
    await vscode.commands.get('ownClock.insert')?.();
    const { validateInput } = vscode.showInputBox.mock.calls[0]![0];
    expect(validateInput('[]').severity).toBe(InputBoxValidationSeverity.Error);
    expect(validateInput('[]YYYY').severity).toBe(InputBoxValidationSeverity.Info);
    expect(vscode.updateState).not.toHaveBeenCalled();
  });

  it('warns without reporting success when the clipboard is unavailable', async () => {
    startClock({});
    vscode.writeText.mockRejectedValueOnce(new Error('Clipboard busy'));
    await vscode.commands.get('ownClock.copy')?.();
    expect(vscode.showWarningMessage).toHaveBeenCalledWith(expect.stringContaining('clipboard'));
    expect(vscode.setStatusBarMessage).not.toHaveBeenCalled();
  });

  it.each(['declined', 'rejected'])('warns when an edit is %s', async outcome => {
    startClock({});
    if (outcome === 'declined') {
      vscode.edit.mockResolvedValueOnce(false);
    } else {
      vscode.edit.mockRejectedValueOnce(new Error('Editor closed'));
    }
    await vscode.commands.get('ownClock.insert')?.({ format: 'HH:mm' });
    expect(vscode.showWarningMessage).toHaveBeenCalledWith(
      expect.stringContaining('could not insert'),
    );
  });

  it('inserts the same time at every selection in one edit', async () => {
    startClock({ timeZone: 'UTC' });
    await vscode.commands.get('ownClock.insert')?.({ format: 'HH:mm' });
    expect(vscode.edit).toHaveBeenCalledTimes(1);
    expect(vscode.replace.mock.calls).toEqual([
      [{ index: 0 }, '14:59'],
      [{ index: 1 }, '14:59'],
    ]);
    expect(vscode.showWarningMessage).not.toHaveBeenCalled();
  });

  it('inserts at every selection even if saving the custom format fails', async ({
    onTestFinished,
  }) => {
    const log = vi.spyOn(console, 'warn').mockImplementation(() => {});
    onTestFinished(() => log.mockRestore());
    startClock({ timeZone: 'UTC' });
    vscode.showQuickPick.mockResolvedValueOnce({ custom: true });
    vscode.showInputBox.mockResolvedValueOnce(' YYYY-MM-DD ');
    const error = new Error('Storage unavailable');
    vscode.updateState.mockRejectedValueOnce(error);

    await vscode.commands.get('ownClock.insert')?.();

    expect(vscode.updateState).toHaveBeenCalledWith('ownClock.lastCustomFormat', 'YYYY-MM-DD');
    expect(log).toHaveBeenCalledWith(expect.stringContaining('Own Clock'), error);
    expect(vscode.edit).toHaveBeenCalledOnce();
    expect(vscode.replace.mock.calls).toEqual([
      [{ index: 0 }, '2026-12-12'],
      [{ index: 1 }, '2026-12-12'],
    ]);
    expect(vscode.showWarningMessage).not.toHaveBeenCalled();
  });

  it('inserts the time of confirmation without waiting for the saved custom format', async () => {
    startClock({ timeZone: 'UTC' });
    vscode.showQuickPick.mockResolvedValueOnce({ custom: true });
    vscode.showInputBox.mockResolvedValueOnce('YYYY-MM-DD');
    vscode.updateState.mockReturnValueOnce(new Promise(() => {}));
    await vscode.commands.get('ownClock.insert')?.();
    expect(vscode.updateState).toHaveBeenCalledWith('ownClock.lastCustomFormat', 'YYYY-MM-DD');
    expect(vscode.replace).toHaveBeenCalledWith({ index: 0 }, '2026-12-12');
  });

  it.each(['picker', 'custom format'])('cancels the %s without editing or warning', async step => {
    startClock({});
    vscode.showQuickPick.mockResolvedValueOnce(step === 'picker' ? undefined : { custom: true });
    await vscode.commands.get('ownClock.insert')?.();
    expect(vscode.showQuickPick).toHaveBeenCalledOnce();
    expect(vscode.showInputBox).toHaveBeenCalledTimes(step === 'picker' ? 0 : 1);
    expect(vscode.edit).not.toHaveBeenCalled();
    expect(vscode.showWarningMessage).not.toHaveBeenCalled();
  });
});

describe('formatter lifetime', () => {
  // Track an entry outside the clock configuration to detect retained, unused formatters.
  const formatter = () => getFormatter('en-US', { timeZone: 'Pacific/Chatham' });

  it('releases cached formatters and cancels the timer on disposal', () => {
    const subscriptions: ExtensionContext['subscriptions'] = [];
    startClock({ format: 'HH:mm:ss' }, subscriptions);
    const initial = formatter();
    expect(vi.getTimerCount()).toBe(1);
    subscriptions.forEach(subscription => subscription.dispose());
    expect(vi.getTimerCount()).toBe(0);
    expect(formatter()).not.toBe(initial);
  });

  it('reuses formatters across ticks and appearance changes, then releases them on locale changes', () => {
    const settings = { locale: 'en-GB', timeZone: 'UTC', icon: 'none' };
    startClock(settings);
    const initial = formatter();
    vi.advanceTimersByTime(60_000);
    expect(formatter()).toBe(initial);
    const change = (key: string) =>
      vscode.onDidChangeConfiguration.mock.lastCall?.[0]({
        affectsConfiguration: (section: string) =>
          section === 'ownClock' || section === 'ownClock.' + key,
      });
    settings.icon = 'default';
    change('icon');
    expect(formatter()).toBe(initial);
    settings.locale = 'pl-PL';
    change('locale');
    expect(formatter()).not.toBe(initial);
  });

  it('releases old formatters only when the system zone actually changes on focus', () => {
    startClock({});
    const initial = formatter();
    const focus = () => vscode.onDidChangeWindowState.mock.lastCall?.[0]({ focused: true });
    focus();
    expect(formatter()).toBe(initial);
    vi.stubEnv('TZ', 'Asia/Tokyo');
    focus();
    expect(formatter()).not.toBe(initial);
  });
});

describe('clock lifecycle', () => {
  const settings = {
    format: 'HH:mm:ss',
    timeZone: 'UTC',
    timeZones: ['Asia/Tokyo'],
    statusBarTimeZoneSeparator: '|',
  };

  it('updates copy and insert formats without touching the status bar or formatter cache', async () => {
    const config = { ...settings, copyFormat: 'HH:mm', insertFormats: ['YYYY'] };
    const items = startClock(config);
    const initial = getFormatter('en-US', { timeZone: 'Pacific/Chatham' });
    const change = vscode.onDidChangeConfiguration.mock.lastCall?.[0];
    config.copyFormat = 'YYYY-MM-DD';
    config.insertFormats = ['DD.MM.YYYY'];
    change({
      affectsConfiguration: (key: string) =>
        ['ownClock', 'ownClock.copyFormat', 'ownClock.insertFormats'].includes(key),
    });
    await vscode.commands.get('ownClock.copy')?.();
    await vscode.commands.get('ownClock.insert')?.();
    expect(vscode.writeText).toHaveBeenCalledWith('2026-12-12');
    expect(vscode.showQuickPick.mock.lastCall?.[0]).toContainEqual(
      expect.objectContaining({ label: '12.12.2026', format: 'DD.MM.YYYY' }),
    );
    expect(items).toHaveLength(3);
    for (const item of items) {
      expect(item.dispose).not.toHaveBeenCalled();
      expect(item.show).toHaveBeenCalledOnce();
    }
    expect(getFormatter('en-US', { timeZone: 'Pacific/Chatham' })).toBe(initial);
    expect(vi.getTimerCount()).toBe(1);
  });

  it('leaves the context menu to VS Code and handles simultaneous clock and command changes', async () => {
    const config = { ...settings, copyFormat: 'HH:mm' };
    const [main] = startClock(config);
    const change = vscode.onDidChangeConfiguration.mock.lastCall?.[0];
    change({
      affectsConfiguration: (key: string) =>
        key === 'ownClock' || key === 'ownClock.insertInContextMenu',
    });
    expect(vscode.getConfiguration).toHaveBeenCalledOnce();
    config.format = 'HH:mm';
    config.copyFormat = 'YYYY';
    change({
      affectsConfiguration: (key: string) =>
        ['ownClock', 'ownClock.format', 'ownClock.copyFormat'].includes(key),
    });
    expect(main?.setText).toHaveBeenLastCalledWith('14:59');
    await vscode.commands.get('ownClock.copy')?.();
    expect(vscode.writeText).toHaveBeenCalledWith('2026');
  });

  describe('color themes', () => {
    const switchTheme = (kind: number) => {
      vscode.activeColorTheme.kind = kind;
      vscode.onDidChangeActiveColorTheme.mock.calls[0]![0]();
    };
    /** Colors of the current items: main clock, then separator and zone for each time zone. */
    const colors = (items: ReturnType<typeof statusBarItem>[]) =>
      items
        .filter(item => item.dispose.mock.calls.length === 0)
        .map(item => (item as { color?: unknown }).color);
    const tooltip = ([main]: ReturnType<typeof statusBarItem>[]) =>
      main?.setTooltip.mock.lastCall?.[0].value;
    const dark = {
      timeZone: 'UTC',
      color: '#c6fff5',
      statusBarTimeZoneSeparator: '|',
      statusBarTimeZoneSeparatorColor: '#808080',
      tooltipTodayColor: '#f14c4c',
      tooltipHeaderColor: '#4fc1ff',
    };

    it.each([1, 4])('switches all colors with light theme kind %i and back', kind => {
      const items = startClock({
        ...dark,
        colorLight: '#115e59',
        statusBarTimeZoneSeparatorColorLight: '#404040',
        tooltipTodayColorLight: '#b91c1c',
        tooltipHeaderColorLight: '#1d4ed8',
        timeZones: [{ timeZone: 'Europe/London', color: '#ff8000', colorLight: '#9a3412' }],
      });
      const expectDark = () => {
        expect(colors(items)).toEqual(['#c6fff5', '#808080', '#ff8000']);
        expect(tooltip(items)).toContain('color:#f14c4c;');
        expect(tooltip(items)).toContain('color:#4fc1ff;');
      };
      expectDark();
      switchTheme(kind);
      expect(colors(items)).toEqual(['#115e59', '#404040', '#9a3412']);
      expect(tooltip(items)).toContain('color:#b91c1c;');
      expect(tooltip(items)).toContain('color:#1d4ed8;');
      // High contrast without "light" is a dark theme.
      switchTheme(3);
      expectDark();
    });

    it('uses the defaults in a light theme when only fixed dark colors are set', () => {
      vscode.activeColorTheme.kind = 1;
      const items = startClock({
        ...dark,
        timeZones: [{ timeZone: 'Asia/Tokyo', color: '#ff8000' }],
      });
      expect(colors(items)).toEqual([undefined, { id: 'ownClock.dimmed' }, undefined]);
      expect(tooltip(items)).toContain('color:var(--vscode-ownClock-red);');
      expect(tooltip(items)).not.toMatch(/color:#/);
    });

    it.each([
      ['a light color', '#ff8000', '#9a3412', '#ff8000', '#9a3412'],
      ['only a fixed color', '#ff8000', '', '#ff8000', 'var(--vscode-ownClock-tooltipHeader)'],
      [
        'a palette color',
        'ownClock.pink',
        '',
        'var(--vscode-ownClock-pink)',
        'var(--vscode-ownClock-pink)',
      ],
    ])(
      'switches the tooltip header of a zone with %s',
      (_, color, colorLight, darkHeader, lightHeader) => {
        const items = startClock({
          timeZone: 'UTC',
          timeZones: [{ timeZone: 'Asia/Tokyo', color, colorLight }],
        });
        // A change of the theme replaces the zone item, so take the latest one.
        const expectHeaders = (expected: string) => {
          expect(items.at(-1)?.setTooltip.mock.lastCall?.[0].value).toContain(
            `### <span style="color:${expected};">`,
          );
          expect(tooltip(items)).toContain(
            '### <span style="color:var(--vscode-ownClock-tooltipHeader);">',
          );
        };
        expectHeaders(darkHeader);
        switchTheme(1);
        expectHeaders(lightHeader);
        switchTheme(2);
        expectHeaders(darkHeader);
      },
    );
  });

  it('updates colors, icons and click actions on the existing items', () => {
    const config = { ...settings, color: '', icon: 'none', clickAction: 'copy' };
    const items = startClock(config);
    const [main, separator, tokyo] = items;
    const change = vscode.onDidChangeConfiguration.mock.lastCall?.[0];
    config.color = '#abc';
    config.icon = 'default';
    config.clickAction = 'insert';
    change({
      affectsConfiguration: (key: string) =>
        ['ownClock', 'ownClock.color', 'ownClock.icon', 'ownClock.clickAction'].includes(key),
    });
    expect(items).toHaveLength(3);
    expect(items.map(item => (item as { color?: unknown }).color)).toEqual([
      '#abc',
      { id: 'ownClock.dimmed' },
      undefined,
    ]);
    expect(main?.command).toBe('ownClock.insert');
    expect(separator?.command).toBe('ownClock.insert');
    expect(tokyo?.command).toMatchObject({
      command: 'ownClock.insert',
      arguments: [{ timeZone: 'Asia/Tokyo' }],
    });
    expect(main?.setText).toHaveBeenLastCalledWith('$(own-clock-clock)  14:59:58');
    config.clickAction = 'none';
    change({
      affectsConfiguration: (key: string) => key === 'ownClock' || key === 'ownClock.clickAction',
    });
    for (const item of items) {
      expect(item.dispose).not.toHaveBeenCalled();
      expect(item).toHaveProperty('command', undefined);
    }
    expect(separator?.setText).toHaveBeenLastCalledWith('|');
    expect(vi.getTimerCount()).toBe(1);
  });

  it('adds, edits and removes a separator without replacing the clocks', () => {
    const config = { ...settings, statusBarTimeZoneSeparator: '' };
    const items = startClock(config);
    const setSeparator = (text: string) => {
      config.statusBarTimeZoneSeparator = text;
      vscode.onDidChangeConfiguration.mock.lastCall?.[0]({
        affectsConfiguration: (key: string) =>
          key === 'ownClock' || key === 'ownClock.statusBarTimeZoneSeparator',
      });
    };
    setSeparator('|');
    setSeparator(' · ');
    expect(items[2]?.setText).toHaveBeenLastCalledWith('·');
    setSeparator(' ');
    expect(items).toHaveLength(3);
    expect(items[2]?.dispose).toHaveBeenCalledOnce();
    expect(items[0]?.dispose).not.toHaveBeenCalled();
    expect(items[1]?.dispose).not.toHaveBeenCalled();
  });

  it('hides clocks and separators, stops the timer and resumes at the current time', async () => {
    const items = startClock(settings);
    const toggle = vscode.commands.get('ownClock.toggle');
    expect(items).toHaveLength(3);
    await toggle?.();
    expect(vscode.updateState).toHaveBeenLastCalledWith('ownClock.hidden', true);
    expect(vscode.executeCommand).toHaveBeenLastCalledWith('setContext', 'ownClock.hidden', true);
    for (const item of items) {
      expect(item.hide).toHaveBeenCalledOnce();
    }
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(65_000);
    expect(items[0]?.setText).toHaveBeenCalledOnce();

    await toggle?.();
    expect(vscode.updateState).toHaveBeenLastCalledWith('ownClock.hidden', false);
    expect(vscode.executeCommand).toHaveBeenLastCalledWith('setContext', 'ownClock.hidden', false);
    for (const item of items) {
      expect(item.show).toHaveBeenCalledTimes(2);
    }
    expect(items[0]?.setText).toHaveBeenLastCalledWith('15:01:03');
    expect(vi.getTimerCount()).toBe(1);
  });

  it('restores hidden state and stays hidden across focus and settings changes', async () => {
    vscode.getState.mockReturnValueOnce(true);
    const config = { ...settings };
    const items = startClock(config);
    expect(vscode.getState).toHaveBeenCalledWith('ownClock.hidden');
    expect(vscode.executeCommand).toHaveBeenCalledWith('setContext', 'ownClock.hidden', true);
    vscode.onDidChangeWindowState.mock.lastCall?.[0]({ focused: true });
    config.format = 'HH:mm';
    vscode.onDidChangeConfiguration.mock.lastCall?.[0]({ affectsConfiguration: () => true });
    for (const item of items) {
      expect(item.show).not.toHaveBeenCalled();
    }
    expect(vi.getTimerCount()).toBe(0);
    expect(vscode.updateState).not.toHaveBeenCalled();
    await vscode.commands.get('ownClock.toggle')?.();
    expect(items[0]?.setText).toHaveBeenLastCalledWith('14:59');
    expect(vi.getTimerCount()).toBe(1);
  });

  it.each([
    ['left', 10, 1, -10],
    ['right', 20, 2, 20],
  ] as const)(
    'replaces all items when moving to %s at priority %i',
    (alignment, priority, side, expected) => {
      const subscriptions: ExtensionContext['subscriptions'] = [];
      const config = { ...settings, alignment: 'right', priority: 10 };
      const items = startClock(config, subscriptions);
      config.alignment = alignment;
      config.priority = priority;
      vscode.onDidChangeConfiguration.mock.lastCall?.[0]({ affectsConfiguration: () => true });
      expect(items).toHaveLength(6);
      for (const item of items.slice(0, 3)) {
        expect(item.dispose).toHaveBeenCalledOnce();
      }
      for (const item of items.slice(3)) {
        expect(item.alignment).toBe(side);
        expect(item.show).toHaveBeenCalledOnce();
      }
      expect(items[3]?.priority).toBe(expected);
      expect(vi.getTimerCount()).toBe(1);
      subscriptions.forEach(subscription => subscription.dispose());
      for (const item of items) {
        expect(item.dispose).toHaveBeenCalledOnce();
      }
      expect(vi.getTimerCount()).toBe(0);
      expect(vscode.commands.size).toBe(0);
    },
  );
});

describe('status bar updates', () => {
  it('reads each distinct tooltip zone once per minute even with aliases and duplicates', ({
    onTestFinished,
  }) => {
    const readParts = vi.spyOn(Intl.DateTimeFormat.prototype, 'formatToParts');
    onTestFinished(() => readParts.mockRestore());
    const [main] = startClock({
      locale: 'en-GB',
      timeZone: 'Europe/Berlin',
      timeZones: [
        'America/New_York',
        'US/Eastern',
        'Europe/Berlin',
        'Asia/Tokyo',
        ...tooltipOnly('Asia/Tokyo', 'Asia/Kathmandu'),
      ],
    });
    expect(readParts).toHaveBeenCalledTimes(4);
    vi.advanceTimersByTime(2_000);
    expect(readParts).toHaveBeenCalledTimes(8);
    expect(main?.setTooltip.mock.lastCall?.[0].value).toContain('00:00');
  });

  it('keeps the configured names in tooltip headers and comparison rows', () => {
    const [main, montreal] = startClock({
      timeZone: 'Europe/Kyiv',
      timeZones: [{ timeZone: 'America/Montreal', label: 'YUL' }, ...tooltipOnly('Asia/Kolkata')],
    });
    vi.advanceTimersByTime(2_000);
    const mainText = main?.setTooltip.mock.lastCall?.[0].value;
    expect(mainText).toContain('Europe/Kyiv');
    expect(mainText).toContain('">Montreal');
    expect(mainText).toContain('">Kolkata');
    const zoneText = montreal?.setTooltip.mock.lastCall?.[0].value;
    expect(zoneText).toContain('America/Montreal');
    expect(zoneText).toContain('">Kyiv');
  });

  it('shows tooltip-only zones in the table but not in the status bar', () => {
    const items = startClock({
      timeZone: 'UTC',
      timeZones: [{ timeZone: 'Asia/Kolkata', showInStatusBar: false }, 'America/Montreal'],
    });
    expect(items).toHaveLength(2);
    vi.advanceTimersByTime(2_000);
    const table = items[0]?.setTooltip.mock.lastCall?.[0].value;
    expect(table).toMatch(/Kolkata[\s\S]*Montreal/);
    expect(items[1]?.setTooltip.mock.lastCall?.[0].value).toContain('America/Montreal');
  });

  it('stops second ticks and removes the separator while a zone is tooltip-only', () => {
    const zone = { timeZone: 'Asia/Tokyo', format: 'HH:mm:ss', showInStatusBar: true };
    const items = startClock({
      timeZone: 'UTC',
      format: 'HH:mm',
      timeZones: [zone],
      statusBarTimeZoneSeparator: '|',
    });
    const [main, separator, tokyo] = items;
    const changeVisibility = (visible: boolean) => {
      zone.showInStatusBar = visible;
      vscode.onDidChangeConfiguration.mock.lastCall?.[0]({
        affectsConfiguration: (key: string) => key === 'ownClock' || key === 'ownClock.timeZones',
      });
    };
    expect(tokyo?.setText).toHaveBeenLastCalledWith('Tokyo\u200223:59:58');
    changeVisibility(false);
    expect(separator?.dispose).toHaveBeenCalledOnce();
    expect(tokyo?.dispose).toHaveBeenCalledOnce();
    expect(items).toHaveLength(3);
    vi.advanceTimersToNextTimer();
    expect(new Date().toISOString()).toBe('2026-12-12T15:00:00.000Z');
    expect(main?.setTooltip.mock.lastCall?.[0].value).toContain('">Tokyo');
    expect(tokyo?.setText).toHaveBeenCalledOnce();
    changeVisibility(true);
    expect(items).toHaveLength(5);
    expect(items[3]?.setText).toHaveBeenCalledWith('|');
    vi.advanceTimersToNextTimer();
    expect(items[4]?.setText).toHaveBeenLastCalledWith('Tokyo\u200200:00:01');
    expect(main?.setTooltip.mock.lastCall?.[0].value).toContain('">Tokyo');
  });

  it('hides and shows the label of a zone when showLabel changes', () => {
    const zone = { timeZone: 'Asia/Tokyo', format: 'HH:mm', showLabel: true };
    const items = startClock({ timeZone: 'UTC', timeZones: [zone] });
    const changeLabel = (showLabel: boolean) => {
      zone.showLabel = showLabel;
      vscode.onDidChangeConfiguration.mock.lastCall?.[0]({
        affectsConfiguration: (key: string) => key === 'ownClock' || key === 'ownClock.timeZones',
      });
    };
    const expectZone = (index: number, text: string) => {
      const item = items[index];
      expect(items).toHaveLength(index + 1);
      expect(item?.setText).toHaveBeenLastCalledWith(text);
      expect(item?.setAccessibility).toHaveBeenLastCalledWith({ label: 'Tokyo\u200223:59' });
      expect(item?.name).toBe('Own Clock: Tokyo');
      expect(item?.setTooltip.mock.lastCall?.[0].value).toContain('Asia/Tokyo');
    };
    expectZone(1, 'Tokyo\u200223:59');
    changeLabel(false);
    expect(items[1]?.dispose).toHaveBeenCalledOnce();
    expectZone(2, '23:59');
    changeLabel(true);
    expectZone(3, 'Tokyo\u200223:59');
  });

  it('uses only the first alias in the status bar and comparison rows', () => {
    const [main, eastern, newYork] = startClock({
      timeZone: 'UTC',
      timeZones: ['US/Eastern', 'America/New_York', ...tooltipOnly('America/New_York')],
    });
    const table = main?.setTooltip.mock.lastCall?.[0].value;
    expect(table).toContain('">Eastern');
    expect(table).not.toContain('">New York');
    expect(eastern?.setTooltip.mock.lastCall?.[0].value).toContain('US/Eastern');
    expect(newYork).toBeUndefined();
  });

  it('reads settings once on activation and once per relevant change', () => {
    const settings = { format: 'HH:mm:ss', timeZone: 'UTC', icon: 'none' };
    const [main] = startClock(settings);
    expect(vscode.getConfiguration).toHaveBeenCalledOnce();
    const change = vscode.onDidChangeConfiguration.mock.lastCall?.[0];
    change({ affectsConfiguration: () => false });
    expect(vscode.getConfiguration).toHaveBeenCalledOnce();
    settings.icon = 'default';
    settings.timeZone = 'Asia/Tokyo';
    change({ affectsConfiguration: () => true });
    expect(vscode.getConfiguration).toHaveBeenCalledTimes(2);
    expect(main?.setText).toHaveBeenLastCalledWith('$(own-clock-clock)  23:59:58');
  });

  it('skips locale and zone validation on second ticks for all clocks', ({ onTestFinished }) => {
    const [main, tokyo] = startClock({
      locale: 'de_DE',
      timeZone: 'Invalid/Zone',
      format: 'HH:mm:ss',
      timeZones: [{ timeZone: 'Asia/Tokyo', format: 'HH:mm:ss' }],
    });
    const locales = vi.spyOn(Intl, 'getCanonicalLocales');
    const resolved = vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions');
    onTestFinished(() => {
      locales.mockRestore();
      resolved.mockRestore();
    });
    vi.advanceTimersByTime(1_000);
    expect(main?.setText).toHaveBeenLastCalledWith('14:59:59');
    expect(tokyo?.setText).toHaveBeenLastCalledWith('Tokyo\u200223:59:59');
    expect(locales).not.toHaveBeenCalled();
    expect(resolved).not.toHaveBeenCalled();
  });

  it.for(['pl-PL', 'de_DE', ''])(
    'reuses locale "%s" and explicit zones across minute updates',
    (locale, { onTestFinished }) => {
      const [main, tokyo] = startClock({
        locale,
        timeZone: 'Europe/Berlin',
        timeZones: ['Asia/Tokyo', ...tooltipOnly('America/New_York')],
      });
      const locales = vi.spyOn(Intl, 'getCanonicalLocales');
      const resolved = vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions');
      onTestFinished(() => {
        locales.mockRestore();
        resolved.mockRestore();
      });
      vi.advanceTimersByTime(62_000);
      expect(main?.setAccessibility).toHaveBeenCalledTimes(3);
      expect(tokyo?.setTooltip.mock.lastCall?.[0].value).toContain('">New York');
      expect(locales).not.toHaveBeenCalled();
      expect(resolved).not.toHaveBeenCalled();
    },
  );

  it('reuses patterns between ticks and switches both clocks to minute precision', ({
    onTestFinished,
  }) => {
    const compile = vi.spyOn(dateTime, 'compileFormat');
    onTestFinished(() => compile.mockRestore());
    const settings = {
      timeZone: 'UTC',
      format: 'HH:mm:ss',
      timeZones: [{ timeZone: 'Asia/Tokyo', format: 'rfc3339' }],
    };
    const items = startClock(settings);
    vi.advanceTimersByTime(2_000);
    expect(compile).toHaveBeenCalledTimes(2);
    expect(items[0]?.setText).toHaveBeenLastCalledWith('15:00:00');
    expect(items[1]?.setText).toHaveBeenLastCalledWith('Tokyo\u20022026-12-13T00:00:00+09:00');

    settings.format = '[ss] HH:mm';
    settings.timeZones = [{ timeZone: 'Asia/Tokyo', format: 'HH:mm' }];
    vscode.onDidChangeConfiguration.mock.lastCall?.[0]({ affectsConfiguration: () => true });
    expect(items[0]?.setText).toHaveBeenLastCalledWith('ss 15:00');
    expect(items[2]?.setText).toHaveBeenLastCalledWith('Tokyo\u200200:00');
    vi.advanceTimersByTime(59_000);
    expect(items[0]?.setText).toHaveBeenCalledTimes(4);
    expect(items[2]?.setText).toHaveBeenCalledTimes(1);
  });

  it('follows the system zone on focus and at the next minute, including comparison tables', () => {
    const [main, tokyo] = startClock({
      format: 'rfc3339',
      locale: 'en-GB',
      timeZones: ['Asia/Tokyo', ...tooltipOnly('UTC')],
    });
    expect(main?.setText).toHaveBeenLastCalledWith('2026-12-12T14:59:58+00:00');
    vi.stubEnv('TZ', 'America/New_York');
    vscode.onDidChangeWindowState.mock.lastCall?.[0]({ focused: true });
    expect(main?.setText).toHaveBeenLastCalledWith('2026-12-12T09:59:58-05:00');
    expect(main?.setAccessibility.mock.lastCall?.[0].label).toContain('09:59');
    expect(main?.setTooltip.mock.lastCall?.[0].value).toContain('">UTC');
    expect(tokyo?.setTooltip.mock.lastCall?.[0].value).toContain('">New York');

    vi.stubEnv('TZ', 'Asia/Tokyo');
    vi.advanceTimersByTime(2_000);
    expect(main?.setText).toHaveBeenLastCalledWith('2026-12-13T00:00:00+09:00');
    expect(main?.setTooltip.mock.lastCall?.[0].value).toContain('Sunday, 13 December 2026');
    expect(tokyo?.hide).toHaveBeenCalledOnce();
    tokyo?.show.mockClear();
    expect(main?.setTooltip.mock.lastCall?.[0].value).not.toContain('">Tokyo');
    vi.stubEnv('TZ', 'UTC');
    vscode.onDidChangeWindowState.mock.lastCall?.[0]({ focused: true });
    expect(tokyo?.show).toHaveBeenCalledOnce();
  });

  it('ticks per second only while a zone with seconds is visible', () => {
    const [main, utc] = startClock({
      format: 'HH:mm',
      timeZones: [{ timeZone: 'UTC', format: 'HH:mm:ss' }],
    });
    expect(utc?.show).not.toHaveBeenCalled();
    const timeout = vi.spyOn(globalThis, 'setTimeout');
    vi.advanceTimersByTime(1_000);
    expect(timeout).not.toHaveBeenCalled();
    timeout.mockRestore();

    vi.stubEnv('TZ', 'Asia/Tokyo');
    vi.advanceTimersByTime(1_000);
    expect(utc?.show).toHaveBeenCalledOnce();
    expect(main?.setText).toHaveBeenLastCalledWith('00:00');
    vi.advanceTimersByTime(1_000);
    expect(utc?.setText).toHaveBeenLastCalledWith(expect.stringContaining('15:00:01'));
  });

  it('falls back to UTC when the system zone cannot be resolved', () => {
    vi.stubEnv('TZ', 'UTC+1');
    const [main, tokyo] = startClock({
      format: 'HH:mm',
      timeZones: [{ timeZone: 'Asia/Tokyo', format: 'HH:mm' }],
    });
    expect(main?.setText).toHaveBeenLastCalledWith('14:59');
    expect(tokyo?.setText).toHaveBeenLastCalledWith('Tokyo\u200223:59');
  });

  it('copies and inserts in the new system zone before the next refresh', async () => {
    startClock({ format: 'HH:mm', timeZone: 'Invalid/Zone' });
    vi.stubEnv('TZ', 'America/New_York');
    await vscode.commands.get('ownClock.copy')?.();
    await vscode.commands.get('ownClock.insert')?.({ format: 'HH:mm' });
    expect(vscode.writeText).toHaveBeenCalledWith('09:59');
    expect(vscode.replace).toHaveBeenCalledWith(expect.anything(), '09:59');
  });

  it('keeps an explicit zone when the system zone changes', () => {
    const [main] = startClock({ format: 'HH:mm', timeZone: 'UTC' });
    vi.stubEnv('TZ', 'America/New_York');
    vscode.onDidChangeWindowState.mock.lastCall?.[0]({ focused: true });
    expect(main?.setText).toHaveBeenLastCalledWith('14:59');
  });

  it('compares the same set of zones in every tooltip, relative to the hovered clock', () => {
    const items = startClock({
      locale: 'en-GB',
      hourCycle: '24h',
      timeZone: 'Europe/Berlin',
      timeZones: [
        { timeZone: 'America/New_York' },
        'Europe/London',
        ...tooltipOnly('Asia/Tokyo', 'US/Eastern', 'Mars/Olympus'),
      ],
    });

    const rows = items.map(item =>
      item.setTooltip.mock.lastCall?.[0].value
        .replaceAll('&nbsp;', '')
        .replaceAll(/<a [^>]+>|<\/a>/g, '')
        .split('\n')
        .filter(line => line.startsWith('<tr><td>')),
    );
    expect(rows).toEqual([
      [
        '<tr><td>New York</td><td>Sat 09:59</td><td>-6 h</td></tr>',
        '<tr><td>London</td><td>Sat 14:59</td><td>-1 h</td></tr>',
        '<tr><td>Tokyo</td><td>Sat 23:59</td><td>+8 h</td></tr>',
      ],
      [
        '<tr><td>Berlin</td><td>Sat 15:59</td><td>+6 h</td></tr>',
        '<tr><td>London</td><td>Sat 14:59</td><td>+5 h</td></tr>',
        '<tr><td>Tokyo</td><td>Sat 23:59</td><td>+14 h</td></tr>',
      ],
      [
        '<tr><td>Berlin</td><td>Sat 15:59</td><td>+1 h</td></tr>',
        '<tr><td>New York</td><td>Sat 09:59</td><td>-5 h</td></tr>',
        '<tr><td>Tokyo</td><td>Sat 23:59</td><td>+9 h</td></tr>',
      ],
    ]);
  });

  it('rebuilds only the calendar whose local date changed', ({ onTestFinished }) => {
    const weekdays = vi.spyOn(dateTime, 'weekdayNames');
    onTestFinished(() => weekdays.mockRestore());
    const [main, tokyo] = startClock({
      timeZone: 'UTC',
      timeZones: ['Asia/Tokyo'],
    });
    expect(weekdays).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(2_000);
    expect(main?.setTooltip.mock.lastCall?.[0].value).toContain(
      '<b>&nbsp;&nbsp;12&nbsp;&nbsp;</b>',
    );
    expect(tokyo?.setTooltip.mock.lastCall?.[0].value).toContain(
      '<b>&nbsp;&nbsp;13&nbsp;&nbsp;</b>',
    );
    expect(weekdays).toHaveBeenCalledTimes(3);
    vi.advanceTimersByTime(60_000);
    expect(weekdays).toHaveBeenCalledTimes(3);
    expect(main?.setTooltip).toHaveBeenCalledTimes(3);
  });

  it('refreshes calendar colors and week start after a settings change on the same day', () => {
    const settings = {
      locale: 'en-US',
      timeZone: 'UTC',
      weekStart: 'default',
      tooltipTodayColor: '#abc',
    };
    const [main] = startClock(settings);
    const calendar = () => main?.setTooltip.mock.lastCall?.[0].value;
    expect(calendar()).toMatch(/<thead><tr><th align="center">&nbsp;&nbsp;Sun/);
    expect(calendar()).toContain('color:#abc;background-color:');
    settings.tooltipTodayColor = '#def';
    vscode.onDidChangeConfiguration.mock.lastCall?.[0]({ affectsConfiguration: () => true });
    expect(calendar()).toContain('color:#def;background-color:');
    settings.weekStart = 'monday';
    vscode.onDidChangeConfiguration.mock.lastCall?.[0]({ affectsConfiguration: () => true });
    expect(calendar()).toMatch(/<thead><tr><th align="center">&nbsp;&nbsp;Mon/);
  });

  it('uses the territorial default or Monday for each zone calendar', () => {
    const items = startClock({
      locale: 'en-GB',
      timeZone: 'Europe/Berlin',
      weekStart: 'monday',
      timeZones: [
        'America/New_York',
        { timeZone: 'America/Chicago', weekStart: '' },
        { timeZone: 'America/Denver', weekStart: 'default' },
        { timeZone: 'America/Los_Angeles', weekStart: 'mon' },
      ],
    });

    const firstColumns = items.map(
      item =>
        item.setTooltip.mock.lastCall?.[0].value.match(
          /<thead><tr><th align="center">&nbsp;&nbsp;(\w+)/,
        )?.[1],
    );
    expect(firstColumns).toEqual(['Mon', 'Sun', 'Sun', 'Sun', 'Mon']);
  });

  it('updates only the second-precision zone between minutes and refreshes its local tooltip at midnight', () => {
    const [main, london, tokyo] = startClock({
      locale: 'en-GB',
      hourCycle: '24h',
      timeZone: 'Europe/Berlin',
      timeZones: [
        'Europe/London',
        { timeZone: 'Asia/Tokyo', format: 'HH:mm:ss' },
        ...tooltipOnly('Europe/London', 'Asia/Tokyo'),
      ],
    });

    vi.advanceTimersByTime(1_000);
    expect(main?.setText).toHaveBeenCalledTimes(1);
    expect(london?.setText).toHaveBeenCalledTimes(1);
    expect(tokyo?.setText).toHaveBeenLastCalledWith('Tokyo\u200223:59:59');
    expect(tokyo?.setAccessibility).toHaveBeenLastCalledWith({ label: 'Tokyo\u200223:59:59' });
    expect(tokyo?.setTooltip).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(1_000);
    expect(main?.setText).toHaveBeenCalledTimes(2);
    expect(london?.setText).toHaveBeenCalledTimes(2);
    expect(tokyo?.setText).toHaveBeenLastCalledWith('Tokyo\u200200:00:00');
    expect(main?.setTooltip.mock.lastCall?.[0].value).toContain('Saturday, 12 December 2026');
    expect(tokyo?.setTooltip.mock.lastCall?.[0].value).toContain('Sunday, 13 December 2026');

    vscode.onDidChangeWindowState.mock.lastCall?.[0]({ focused: true });
    expect(main?.setText).toHaveBeenCalledTimes(3);
    expect(london?.setTooltip).toHaveBeenCalledTimes(3);
    expect(tokyo?.setTooltip).toHaveBeenCalledTimes(3);
  });

  it.each([
    ['HH:mm', '15:00', '15:01', 60_000],
    ['HH:mm:ss', '15:00:00', '15:00:01', 1_000],
  ] as const)(
    'catches up when rendering %s crosses a tick boundary',
    (format, current, next, interval) => {
      const [main] = startClock({ format, timeZone: 'UTC' });
      vi.setSystemTime(new Date('2026-12-12T14:59:59.998Z'));
      main?.setText.mockImplementationOnce(() => {
        vi.setSystemTime(new Date('2026-12-12T15:00:00.002Z'));
      });
      vscode.onDidChangeWindowState.mock.lastCall?.[0]({ focused: true });

      vi.advanceTimersByTime(1);
      expect(main?.setText).toHaveBeenLastCalledWith(current);
      expect(vi.getTimerCount()).toBe(1);
      vi.advanceTimersByTime(interval - 3);
      expect(main?.setText).toHaveBeenLastCalledWith(next);
    },
  );

  it('logs once per failure streak and refreshes the whole clock on recovery', ({
    onTestFinished,
  }) => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    onTestFinished(() => log.mockRestore());
    const [main] = startClock({ format: 'HH:mm:ss', timeZone: 'UTC' });
    const fail = () => {
      throw new Error('Status bar unavailable');
    };
    main?.setText.mockImplementationOnce(fail).mockImplementationOnce(fail);
    vi.advanceTimersByTime(2_000);
    expect(log).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1_000);
    expect(main?.setText).toHaveBeenLastCalledWith('15:00:01');
    expect(main?.setTooltip).toHaveBeenCalledTimes(2);

    main?.setText.mockImplementationOnce(fail);
    vi.advanceTimersByTime(2_000);
    expect(log).toHaveBeenCalledTimes(2);
    expect(main?.setTooltip).toHaveBeenCalledTimes(3);
    expect(vi.getTimerCount()).toBe(1);
  });

  it('switches from minute ticks to second ticks when the main clock gains seconds', () => {
    const settings = { format: 'HH:mm' };
    const [main] = startClock(settings);
    vi.advanceTimersByTime(1_000);
    expect(main?.setText).toHaveBeenCalledTimes(1);

    settings.format = 'HH:mm:ss';
    vscode.onDidChangeConfiguration.mock.lastCall?.[0]({ affectsConfiguration: () => true });
    vi.advanceTimersByTime(2_000);
    expect(main?.setText).toHaveBeenCalledTimes(4);
    expect(main?.setAccessibility).toHaveBeenCalledTimes(3);
    expect(main?.setTooltip).toHaveBeenCalledTimes(3);
  });

  it('shows every separator as its own item with one color, hidden from screen readers', () => {
    const items = startClock({
      hourCycle: '24h',
      timeZone: 'Europe/Berlin',
      timeZones: [{ timeZone: 'Asia/Tokyo', color: '#4fc1ff' }, 'America/New_York'],
      statusBarTimeZoneSeparator: ' | ',
      statusBarTimeZoneSeparatorColor: '#808080',
    });
    const [main, tokyoSeparator, tokyo, newYorkSeparator, newYork] = items;

    const priorities = items.map(item => item.priority);
    expect(priorities).toEqual([...priorities].sort((a, b) => b - a));
    for (const separator of [tokyoSeparator, newYorkSeparator]) {
      expect(separator?.setText).toHaveBeenCalledWith('|');
      expect(separator).toMatchObject({ color: '#808080' });
      expect(separator?.setAccessibility).toHaveBeenCalledWith({ label: '', role: 'presentation' });
      expect(separator?.show).toHaveBeenCalled();
    }
    expect(tokyo).toMatchObject({ color: '#4fc1ff' });
    expect(tokyo?.setText).toHaveBeenLastCalledWith('Tokyo\u200223:59');
    expect(newYork?.setText).toHaveBeenLastCalledWith('New York\u200209:59');
    expect(main?.setText).toHaveBeenLastCalledWith('15:59');
  });

  it.each(['', '#12'])('uses the defaults for zones and separators with color %j', color => {
    const [main, separator, tokyo] = startClock({
      color: '#abc',
      timeZones: [{ timeZone: 'Asia/Tokyo', color }],
      statusBarTimeZoneSeparator: '|',
      statusBarTimeZoneSeparatorColor: color,
    });
    expect(main).toMatchObject({ color: '#abc' });
    expect(separator).toMatchObject({ color: { id: 'ownClock.dimmed' } });
    expect(tokyo).toMatchObject({ color: undefined });
  });

  it('shows a plain label after the default separator by default', () => {
    const [, separator, tokyo] = startClock({
      hourCycle: '24h',
      timeZones: ['Asia/Tokyo'],
      statusBarTimeZoneSeparator: undefined,
    });
    expect(separator?.setText).toHaveBeenLastCalledWith('|');
    expect(tokyo?.setText).toHaveBeenLastCalledWith('Tokyo\u200223:59');
  });

  it('creates no separator items for an empty separator', () => {
    const items = startClock({
      timeZones: ['Asia/Tokyo'],
      statusBarTimeZoneSeparator: '  ',
      statusBarTimeZoneSeparatorColor: '#808080',
    });
    expect(items).toHaveLength(2);
  });
});

describe('zone commands', () => {
  const clock = { timeZone: 'UTC', label: 'HQ', color: 'red', format: 'HH:mm' };
  const own = (values: object) => (key: string) => (key === 'timeZones' ? values : {});
  const pickZone = (name: string) => (items: { label: string }[]) =>
    items.find(item => item.label === name);
  const added = (timeZone: string, showInStatusBar = true) => ({
    timeZone,
    label: '',
    showLabel: true,
    format: '',
    copyFormat: '',
    color: '',
    colorLight: '',
    weekStart: 'default',
    showInStatusBar,
  });
  /** Answers every step of Add Time Zone: quick picks and the input boxes between them. */
  const answer = (
    zone: string,
    place = 'Status bar and tooltip',
    {
      label = '',
      format = 'Default',
      copyFormat = 'Default',
      custom = '',
      color = 'Default',
      customColor = '',
      customLight = undefined as string | undefined,
      week = 'Default',
    } = {},
  ) => {
    vscode.showQuickPick
      .mockImplementationOnce(pickZone(zone))
      .mockImplementationOnce(pickZone(place))
      .mockImplementationOnce(pickZone(format))
      .mockImplementationOnce(pickZone(copyFormat))
      .mockImplementationOnce(pickZone(color))
      .mockImplementationOnce(pickZone(week));
    vscode.showInputBox.mockResolvedValueOnce(label);
    if (custom) vscode.showInputBox.mockResolvedValueOnce(custom);
    if (customColor) vscode.showInputBox.mockResolvedValueOnce(customColor);
    if (customLight !== undefined) vscode.showInputBox.mockResolvedValueOnce(customLight);
  };
  const openCommands = [
    'workbench.action.openSettingsJson',
    'workbench.action.openWorkspaceSettingsFile',
    'workbench.action.openFolderSettingsFile',
  ];
  it.each([
    [{}, 1],
    [{ globalValue: [clock] }, 1],
    [{ globalValue: [], workspaceValue: [clock] }, 2],
    [{ workspaceValue: [], workspaceFolderValue: [clock] }, 3],
  ] as const)('adds at the effective scope for %o', async (values, target) => {
    startClock({});
    const update = vi.fn();
    vscode.getConfiguration.mockReturnValue({ inspect: own(values), update });
    answer('Asia/Kathmandu');
    await vscode.commands.get('ownClock.addTimeZone')?.();
    expect(update).toHaveBeenCalledWith(
      'timeZones',
      Object.keys(values).length ? [clock, added('Asia/Kathmandu')] : [added('Asia/Kathmandu')],
      target,
    );
    expect(vscode.executeCommand).toHaveBeenCalledWith(openCommands[target - 1], {
      revealSetting: { key: 'ownClock.timeZones', edit: false },
    });
  });

  it('previews available zones and omits the main zone and configured aliases', async () => {
    startClock({ timeZone: 'Asia/Tokyo', locale: 'en-GB', hourCycle: '24h' });
    vscode.getConfiguration.mockReturnValue({ inspect: own({ globalValue: ['US/Eastern'] }) });
    await vscode.commands.get('ownClock.addTimeZone')?.();
    const items = vscode.showQuickPick.mock.calls[0]?.[0];
    expect(items).toContainEqual(
      expect.objectContaining({
        label: 'Asia/Kathmandu',
        description: expect.stringMatching(/20:44.*UTC\+5:45/),
      }),
    );
    const labels = items.map((item: { label: string }) => item.label);
    expect(labels).not.toContain('Asia/Tokyo');
    expect(labels).not.toContain('America/New_York');
    expect(labels).toContain('Europe/London');
  });
  it('offers the system zone with a hint when the main zone follows the system', async () => {
    startClock({});
    const update = vi.fn();
    vscode.getConfiguration.mockReturnValue({ inspect: own({ globalValue: [] }), update });
    answer('UTC');
    await vscode.commands.get('ownClock.addTimeZone')?.();
    expect(vscode.showQuickPick.mock.calls[0]?.[0]).toContainEqual(
      expect.objectContaining({
        label: 'UTC',
        description: expect.stringContaining('system zone, hidden while the clock uses it'),
      }),
    );
    expect(update).toHaveBeenCalledWith('timeZones', [added('UTC')], 1);
  });

  it('adds a tooltip-only zone', async () => {
    startClock({});
    const update = vi.fn();
    vscode.getConfiguration.mockReturnValue({ inspect: own({ globalValue: [] }), update });
    answer('Asia/Tokyo', 'Tooltip only');
    await vscode.commands.get('ownClock.addTimeZone')?.();
    expect(update).toHaveBeenCalledWith('timeZones', [added('Asia/Tokyo', false)], 1);
  });
  it('asks for label, format, color and week start with previews and validation', async () => {
    startClock({ locale: 'en-GB', hourCycle: '24h' });
    const update = vi.fn();
    vscode.getConfiguration.mockReturnValue({ inspect: own({ globalValue: [] }), update });
    answer('Asia/Tokyo', 'Status bar and tooltip', {
      label: ' TYO ',
      format: '$(edit) Custom format…',
      custom: 'HH:mm',
      copyFormat: 'rfc3339',
      color: '$(edit) Custom color…',
      customColor: ' #4fc1ff ',
      customLight: ' teal ',
      week: 'Monday',
    });
    await vscode.commands.get('ownClock.addTimeZone')?.();
    expect(update).toHaveBeenCalledWith(
      'timeZones',
      [
        {
          timeZone: 'Asia/Tokyo',
          label: 'TYO',
          showLabel: true,
          format: 'HH:mm',
          copyFormat: 'rfc3339',
          color: '#4fc1ff',
          colorLight: 'teal',
          weekStart: 'mon',
          showInStatusBar: true,
        },
      ],
      1,
    );
    expect(vscode.showQuickPick.mock.calls[2]?.[0]).toContainEqual(
      expect.objectContaining({ label: 'Default', description: '23:59', format: '' }),
    );
    const [label, custom, color, light] = vscode.showInputBox.mock.calls.map(
      ([options]) => options,
    );
    expect(label.placeHolder).toBe('Tokyo');
    expect(custom.validateInput('HH:mm')).toMatchObject({ message: 'Preview: 23:59' });
    for (const invalid of ['', '   ', '[]', '[ ]']) {
      expect(custom.validateInput(invalid).severity).toBe(InputBoxValidationSeverity.Error);
    }
    expect(color.validateInput('')).toContain('hex color');
    expect(color.validateInput('charts.blue')).toBeUndefined();
    expect(color.validateInput('not a color')).toContain('hex color');
    expect(light.prompt).toContain('light themes');
    expect(light.validateInput('')).toBeUndefined();
    expect(light.validateInput('not a color')).toContain('hex color');
  });
  it('saves the selected palette color by id', async () => {
    startClock({});
    const update = vi.fn();
    vscode.getConfiguration.mockReturnValue({ inspect: own({}), update });
    answer('Asia/Tokyo', 'Status bar and tooltip', { color: 'ownClock.cyan' });
    await vscode.commands.get('ownClock.addTimeZone')?.();
    expect(update).toHaveBeenCalledWith(
      'timeZones',
      [{ ...added('Asia/Tokyo'), color: 'ownClock.cyan' }],
      1,
    );
  });
  it('asks for no light color after a custom theme color', async () => {
    startClock({});
    const update = vi.fn();
    vscode.getConfiguration.mockReturnValue({ inspect: own({}), update });
    answer('Asia/Tokyo', 'Status bar and tooltip', {
      color: '$(edit) Custom color…',
      customColor: 'charts.blue',
    });
    await vscode.commands.get('ownClock.addTimeZone')?.();
    expect(vscode.showInputBox).toHaveBeenCalledTimes(2);
    expect(update).toHaveBeenCalledWith(
      'timeZones',
      [{ ...added('Asia/Tokyo'), color: 'charts.blue' }],
      1,
    );
  });
  it('saves the selected preset by name', async () => {
    startClock({});
    const update = vi.fn();
    vscode.getConfiguration.mockReturnValue({ inspect: own({}), update });
    answer('Asia/Tokyo', 'Status bar and tooltip', { format: 'rfc3339' });
    await vscode.commands.get('ownClock.addTimeZone')?.();
    expect(update).toHaveBeenCalledWith(
      'timeZones',
      [{ ...added('Asia/Tokyo'), format: 'rfc3339' }],
      1,
    );
  });

  const steps = [
    ['zone', 'pick', 'Asia/Tokyo'],
    ['placement', 'pick', 'Tooltip only'],
    ['label', 'input', 'TYO'],
    ['format', 'pick', '$(edit) Custom format…'],
    ['custom pattern', 'input', 'HH:mm'],
    ['copy format', 'pick', 'Default'],
    ['color', 'pick', '$(edit) Custom color…'],
    ['custom color', 'input', 'orange'],
    ['custom light color', 'input', 'teal'],
    ['week start', 'pick', 'Monday'],
  ] as const;
  it.each(steps.map(([name], index) => ({ name, index })))(
    'stops Add Time Zone without writing or opening settings on Escape at $name',
    async ({ index }) => {
      startClock({});
      const update = vi.fn();
      vscode.getConfiguration.mockReturnValue({ inspect: own({}), update });
      vscode.executeCommand.mockClear();
      // The first unanswered prompt returns undefined, as when the user presses Escape.
      for (const [, kind, value] of steps.slice(0, index)) {
        if (kind === 'pick') vscode.showQuickPick.mockImplementationOnce(pickZone(value));
        else vscode.showInputBox.mockResolvedValueOnce(value);
      }
      await vscode.commands.get('ownClock.addTimeZone')?.();
      expect(vscode.showQuickPick.mock.calls.length + vscode.showInputBox.mock.calls.length).toBe(
        index + 1,
      );
      expect(update).not.toHaveBeenCalled();
      expect(vscode.executeCommand).not.toHaveBeenCalled();
    },
  );

  it('switches the displayed zones and both commands with the active folder', async () => {
    const folder = (zone: string) => {
      let entries: unknown[] = [zone];
      return {
        get: (key: string) => ({ timeZones: entries, statusBarTimeZoneSeparator: '' })[key],
        inspect: (key: string) => (key === 'timeZones' ? { workspaceFolderValue: entries } : {}),
        update: vi.fn(async (_key: string, next: unknown[]) => {
          entries = next;
        }),
      };
    };
    const first = folder('Asia/Tokyo');
    const second = folder('Europe/Berlin');
    vscode.documentUri.mockReturnValueOnce('/first/a.ts').mockReturnValueOnce('/second/b.ts');
    vscode.getWorkspaceFolder.mockImplementation((file: string) => ({ uri: file.split('/')[1] }));
    vscode.getConfiguration.mockReturnValueOnce(first);
    const items = startClock({});
    expect(vscode.getConfiguration).toHaveBeenCalledWith('ownClock', 'first');
    expect(items[1]?.setText).toHaveBeenCalledWith(expect.stringContaining('Tokyo'));
    vscode.getConfiguration.mockImplementation((_, resource) =>
      resource === 'second' ? second : first,
    );
    vscode.onDidChangeActiveTextEditor.mock.lastCall?.[0]();
    expect(items[1]?.dispose).toHaveBeenCalledOnce();
    expect(items[2]?.setText).toHaveBeenCalledWith(expect.stringContaining('Berlin'));
    answer('Asia/Seoul');
    await vscode.commands.get('ownClock.addTimeZone')?.();
    vscode.showQuickPick.mockImplementationOnce(pickZone('Europe/Berlin'));
    await vscode.commands.get('ownClock.removeTimeZone')?.();
    expect(second.update.mock.calls).toEqual([
      ['timeZones', ['Europe/Berlin', added('Asia/Seoul')], 3],
      ['timeZones', [added('Asia/Seoul')], 3],
    ]);
    expect(first.update).not.toHaveBeenCalled();
  });

  it('keeps the status bar items when the new active editor has the same settings', async () => {
    const uris = ['/first/a.ts', undefined, '/first/b.ts', undefined, '/second/c.ts'];
    uris.forEach(uri => vscode.documentUri.mockReturnValueOnce(uri));
    vscode.getWorkspaceFolder.mockImplementation((file: string) => ({ uri: file.split('/')[1] }));
    const items = startClock({ timeZone: 'UTC', timeZones: ['Asia/Tokyo'] });
    const renders = items[1]?.setText.mock.calls.length;
    // VS Code reports undefined between two editors, also inside one folder.
    for (let i = 1; i < uris.length; i++) {
      vscode.onDidChangeActiveTextEditor.mock.lastCall?.[0]();
    }
    expect(items).toHaveLength(2);
    expect(items[1]?.dispose).not.toHaveBeenCalled();
    expect(items[1]?.setText).toHaveBeenCalledTimes(renders ?? 0);

    // The commands still write to the folder of the active editor.
    const update = vi.fn();
    vscode.getConfiguration.mockClear();
    vscode.getConfiguration.mockReturnValue({
      inspect: own({ workspaceFolderValue: ['Asia/Tokyo'] }),
      update,
    });
    vscode.showQuickPick.mockImplementationOnce(pickZone('Asia/Tokyo'));
    await vscode.commands.get('ownClock.removeTimeZone')?.();
    expect(vscode.getConfiguration).toHaveBeenCalledWith('ownClock', 'second');
    expect(update).toHaveBeenCalledWith('timeZones', [], 3);
  });

  it('keeps the settings of the folder while no editor is active', () => {
    const settingsOf = (zone: string) => ({
      get: (key: string) => ({ timeZones: [zone], statusBarTimeZoneSeparator: '' })[key],
    });
    const workspace = settingsOf('Asia/Seoul');
    const folders = new Map([
      ['first', settingsOf('Asia/Tokyo')],
      ['second', settingsOf('Europe/Berlin')],
    ]);
    vscode.getWorkspaceFolder.mockImplementation((file: string) => {
      const uri = file.split('/')[1] ?? '';
      return folders.has(uri) ? { uri } : undefined;
    });
    vscode.documentUri.mockReturnValueOnce('/first/a.ts');
    vscode.getConfiguration.mockReturnValueOnce(folders.get('first'));
    const items = startClock({});
    vscode.getConfiguration.mockImplementation((_, uri) => folders.get(uri) ?? workspace);
    const itemsAfter = (uri: string | undefined) => {
      vscode.documentUri.mockReturnValueOnce(uri);
      vscode.onDidChangeActiveTextEditor.mock.lastCall?.[0]();
      return items.length;
    };
    // VS Code reports undefined between two editors. Only another list creates a new zone item.
    expect([undefined, '/first/b.ts', undefined].map(itemsAfter)).toEqual([2, 2, 2]);
    expect(itemsAfter('/second/c.ts')).toBe(3);
    expect(items[2]?.setText).toHaveBeenCalledWith(expect.stringContaining('Berlin'));
    // A file outside of all folders uses the settings of the workspace.
    expect(itemsAfter('/other/d.ts')).toBe(4);
    expect(items[3]?.setText).toHaveBeenCalledWith(expect.stringContaining('Seoul'));
  });

  it('removes only the selected duplicate and leaves objects intact on removal and cancellation', async () => {
    startClock({});
    const update = vi.fn();
    vscode.getConfiguration.mockReturnValue({
      inspect: own({ workspaceValue: [clock, 'UTC', 'Europe/Berlin'] }),
      update,
    });
    vscode.showQuickPick.mockResolvedValueOnce(undefined).mockImplementationOnce(items => items[1]);
    await vscode.commands.get('ownClock.removeTimeZone')?.();
    expect(update).not.toHaveBeenCalled();
    await vscode.commands.get('ownClock.removeTimeZone')?.();
    expect(update).toHaveBeenCalledWith('timeZones', [clock, 'Europe/Berlin'], 2);
  });

  it('shows the content of an invalid entry in Remove Time Zone', async () => {
    startClock({});
    const update = vi.fn();
    const entries = [{ zone: 'Asia/Tokyo' }, { timeZone: { id: 'UTC' } }, null, 'UTC', clock];
    vscode.getConfiguration.mockReturnValue({ inspect: own({ globalValue: entries }), update });
    vscode.showQuickPick.mockImplementationOnce(items => items[0]);
    await vscode.commands.get('ownClock.removeTimeZone')?.();
    const items: { label: string }[] = vscode.showQuickPick.mock.lastCall?.[0];
    expect(items.map(item => item.label)).toEqual([
      '{"zone":"Asia/Tokyo"}',
      '{"timeZone":{"id":"UTC"}}',
      'null',
      'UTC',
      'UTC',
    ]);
    expect(update).toHaveBeenCalledWith('timeZones', entries.slice(1), 1);
  });

  /** Configuration whose zone list can change while a command waits for the user. */
  const changing = (initial: unknown) => {
    const state = { value: initial };
    const update = vi.fn();
    vscode.getConfiguration.mockReturnValue({
      inspect: (key: string) => (key === 'timeZones' ? { globalValue: state.value } : {}),
      update,
    });
    return { state, update };
  };

  it.each([
    [{ workspaceValue: [] }, { globalValue: [] }],
    [{ globalValue: [] }, { workspaceValue: [] }],
    [{ workspaceValue: [] }, { workspaceFolderValue: [] }],
  ])('cancels Add Time Zone when the scope changes from %o to %o', async (before, after) => {
    startClock({});
    const update = vi.fn();
    vscode.getConfiguration
      .mockReturnValueOnce({ inspect: own(before), update })
      .mockReturnValueOnce({ inspect: own(after), update });
    vscode.executeCommand.mockClear();
    answer('Asia/Tokyo');
    await vscode.commands.get('ownClock.addTimeZone')?.();
    expect(update).not.toHaveBeenCalled();
    expect(vscode.executeCommand).not.toHaveBeenCalled();
    expect(vscode.showInformationMessage).toHaveBeenCalledWith(
      'Own Clock: the list of time zones changed. No time zone was added.',
    );
  });

  it('keeps zones that are added while Add Time Zone is open', async () => {
    startClock({});
    const { state, update } = changing(['UTC']);
    const defaults = ['Default', 'Default', 'Default', 'Default'];
    for (const name of ['Asia/Tokyo', 'Status bar and tooltip', ...defaults]) {
      vscode.showQuickPick.mockImplementationOnce(pickZone(name));
    }
    // The list changes while the question for the label is open.
    const change = async () => {
      state.value = ['UTC', 'Europe/Paris'];
      return '';
    };
    vscode.showInputBox.mockImplementationOnce(change);
    await vscode.commands.get('ownClock.addTimeZone')?.();
    expect(update).toHaveBeenCalledWith(
      'timeZones',
      ['UTC', 'Europe/Paris', added('Asia/Tokyo')],
      1,
    );
  });

  it('rejects a zone that becomes the main zone while Add Time Zone is open', async () => {
    const settings: Record<string, unknown> = {};
    startClock(settings);
    const update = vi.fn();
    vscode.getConfiguration.mockReturnValue({
      get: (name: string) => settings[name],
      inspect: own({ globalValue: [] }),
      update,
    });
    answer('Asia/Tokyo');
    vscode.showInputBox.mockReset().mockImplementationOnce(async () => {
      settings.timeZone = 'Asia/Tokyo';
      vscode.onDidChangeConfiguration.mock.lastCall?.[0]({
        affectsConfiguration: (section: string) =>
          section === 'ownClock' || section === 'ownClock.timeZone',
      });
      return '';
    });
    vscode.showInputBox.mockResolvedValueOnce('').mockResolvedValueOnce('');
    await vscode.commands.get('ownClock.addTimeZone')?.();
    expect(update).not.toHaveBeenCalled();
    expect(vscode.showInformationMessage).toHaveBeenCalledWith(
      'Own Clock: this time zone is already in use.',
    );
  });

  it('removes the picked zone also when the list changes while the pick is open', async () => {
    startClock({});
    const { state, update } = changing(['UTC', 'Asia/Tokyo', 'UTC']);
    vscode.showQuickPick.mockImplementationOnce(async items => {
      state.value = ['Europe/Paris', 'UTC', 'Asia/Tokyo', 'UTC'];
      return items[2];
    });
    await vscode.commands.get('ownClock.removeTimeZone')?.();
    expect(update).toHaveBeenCalledWith('timeZones', ['Europe/Paris', 'Asia/Tokyo', 'UTC'], 1);
  });

  const listChanged = 'Own Clock: the list of time zones changed. No time zone was removed.';
  it('writes nothing when the picked zone was removed while the pick was open', async () => {
    startClock({});
    const { state, update } = changing(['UTC', 'Asia/Tokyo']);
    vscode.showQuickPick.mockImplementationOnce(async items => {
      state.value = ['UTC'];
      return items[1];
    });
    await vscode.commands.get('ownClock.removeTimeZone')?.();
    expect(update).not.toHaveBeenCalled();
    expect(vscode.showInformationMessage).toHaveBeenCalledWith(listChanged);
  });

  it('keeps the global zones when the workspace list disappears while the pick is open', async () => {
    startClock({});
    const values: Record<string, unknown> = {
      globalValue: ['Asia/Tokyo', 'Europe/London'],
      workspaceValue: ['Asia/Tokyo'],
    };
    const update = vi.fn();
    vscode.getConfiguration.mockReturnValue({ inspect: own(values), update });
    vscode.showQuickPick.mockImplementationOnce(async items => {
      delete values.workspaceValue;
      return items[0];
    });
    await vscode.commands.get('ownClock.removeTimeZone')?.();
    expect(update).not.toHaveBeenCalled();
    expect(vscode.showInformationMessage).toHaveBeenCalledWith(listChanged);
  });

  it('explains why a zone command does nothing', async () => {
    startClock({});
    const { state, update } = changing({ 'Asia/Tokyo': {} });
    await vscode.commands.get('ownClock.addTimeZone')?.();
    await vscode.commands.get('ownClock.removeTimeZone')?.();
    expect(vscode.showWarningMessage).toHaveBeenCalledTimes(2);
    expect(vscode.showWarningMessage).toHaveBeenCalledWith(
      expect.stringContaining('ownClock.timeZones is not a list'),
    );
    state.value = [];
    await vscode.commands.get('ownClock.removeTimeZone')?.();
    expect(vscode.showInformationMessage).toHaveBeenCalledWith(
      'Own Clock: no time zones to remove.',
    );
    expect(vscode.showQuickPick).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });

  it('does not offer a zone that the runtime does not know', async () => {
    startClock({});
    changing([]);
    const original = dateTime.formatZoneTime;
    const format = vi.spyOn(dateTime, 'formatZoneTime').mockImplementation((date, options) => {
      if (options.timeZone === 'Asia/Tokyo') throw new RangeError('Invalid time zone');
      return original(date, options);
    });
    await vscode.commands.get('ownClock.addTimeZone')?.();
    format.mockRestore();
    const labels = vscode.showQuickPick.mock.calls[0]?.[0].map(
      ({ label }: { label: string }) => label,
    );
    expect(labels).toContain('Europe/Berlin');
    expect(labels).not.toContain('Asia/Tokyo');
  });
});

it.each([
  [
    tooltipOnly('Europe/Berlin'),
    // The invisible direction isolates come from formatTimeRange.
    /, UTC: Outside work hours, Berlin: Outside work hours, Work hours overlap: \u2068Mon 09:00-16:00\u2069 \(7 h\)$/,
  ],
  [
    tooltipOnly('Asia/Tokyo'),
    /, UTC: Outside work hours, Tokyo: Outside work hours, Work hours overlap: none in the next 7 days$/,
  ],
  [[], /, UTC: Outside work hours$/],
])(
  'includes the work status of every zone and the shared hours in the main accessible label',
  (timeZones, label) => {
    const [main] = startClock({
      locale: 'en-GB',
      timeZone: 'UTC',
      timeZones,
      workHours: '09:00-17:00',
    });
    expect(main?.setAccessibility).toHaveBeenCalledWith({ label: expect.stringMatching(label) });
  },
);

describe('convert timestamp', () => {
  const convert = () => vscode.commands.get('ownClock.convertTimestamp')?.();
  const settings = {
    timeZone: 'Europe/Berlin',
    timeZones: [
      { timeZone: 'Asia/Tokyo', label: 'Team', showInStatusBar: false },
      'Europe/Berlin',
      'Etc/UTC',
    ],
  };

  /** An input box which the test drives like a user. */
  function inputBox() {
    const listeners: { change?: (value: string) => void; accept?: () => void; hide?: () => void } =
      {};
    const box = {
      value: '',
      validationMessage: undefined as string | undefined,
      onDidChangeValue: (listener: (value: string) => void) => (listeners.change = listener),
      onDidAccept: (listener: () => void) => (listeners.accept = listener),
      onDidHide: (listener: () => void) => (listeners.hide = listener),
      show: vi.fn(),
      hide: vi.fn(() => listeners.hide?.()),
      dispose: vi.fn(),
      type: (value: string) => {
        box.value = value;
        listeners.change?.(value);
      },
      accept: () => listeners.accept?.(),
    };
    vscode.createInputBox.mockReturnValue(box);
    return box;
  }

  // Earlier tests can leave queued answers, which clearAllMocks keeps.
  beforeEach(() => {
    vscode.showQuickPick.mockReset();
  });

  it('lists every zone once for the selection and copies the picked row', async () => {
    startClock(settings);
    vscode.selectedText.mockReturnValue('"1797332400"');
    vscode.showQuickPick.mockImplementationOnce(async items => items[1]);
    await convert();
    expect(vscode.createInputBox).not.toHaveBeenCalled();
    expect(vscode.showQuickPick.mock.lastCall?.[0]).toEqual([
      { label: 'Berlin', description: '2026-12-15 12:00:00 +01:00' },
      { label: 'Team', description: '2026-12-15 20:00:00 +09:00' },
      { label: 'UTC', description: '2026-12-15 11:00:00 +00:00' },
    ]);
    expect(vscode.showQuickPick.mock.lastCall?.[1].title).toBe('Convert Timestamp · 1797332400');
    expect(vscode.writeText).toHaveBeenCalledWith('2026-12-15 20:00:00 +09:00');
  });

  it('shows the error of the selection at once and accepts only a valid value', async () => {
    startClock(settings);
    vscode.selectedText.mockReturnValue('2026-12-15T12:00:00');
    const box = inputBox();
    const done = convert();
    expect(box.value).toBe('2026-12-15T12:00:00');
    expect(box.validationMessage).toMatch(/^Add Z/);
    box.accept();
    expect(box.hide).not.toHaveBeenCalled();
    box.type('2026-12-15T11:00:00Z');
    expect(box.validationMessage).toBeUndefined();
    box.accept();
    await done;
    expect(box.dispose).toHaveBeenCalled();
    expect(vscode.showQuickPick).toHaveBeenCalledOnce();
    expect(vscode.writeText).not.toHaveBeenCalled();
  });

  it.each(['cancel', 'accept'] as const)(
    'shows no list after %s of an empty input',
    async action => {
      startClock(settings);
      vscode.selectedText.mockReturnValue('');
      const box = inputBox();
      const done = convert();
      expect(box.validationMessage).toBeUndefined();
      if (action === 'cancel') box.hide();
      else box.accept();
      await done;
      expect(vscode.showQuickPick).not.toHaveBeenCalled();
    },
  );

  it.each([
    ['1890-01-01T00:00:00Z', '1890-01-01 00:53:28 +00:53:28', '1889-12-31 19:00:00 -05:00'],
    ['0001-01-01T00:00:00Z', '0001-01-01 00:53:28 +00:53:28', '0000-12-31 19:03:58 -04:56:02'],
  ])('keeps the seconds of old offsets for %s', async (value, berlin, newYork) => {
    startClock({ timeZone: 'Europe/Berlin', timeZones: ['America/New_York'] });
    vscode.selectedText.mockReturnValue(value);
    await convert();
    const rows: { description: string }[] = vscode.showQuickPick.mock.lastCall?.[0];
    expect(rows.slice(0, 2).map(row => row.description)).toEqual([berlin, newYork]);
  });

  it.each([
    ['9999-12-31T23:59:59Z', '+010000-01-01 00:59:59 +01:00'],
    ['0000-01-01T00:00:00Z', '-000001-12-31 19:03:58 -04:56:02'],
  ])('converts every copied row of %s again', async (value, expanded) => {
    startClock({ timeZone: 'Europe/Berlin', timeZones: ['America/New_York'] });
    vscode.selectedText.mockReturnValue(value);
    await convert();
    const rows: { description: string }[] = vscode.showQuickPick.mock.lastCall?.[0];
    expect(rows.map(row => row.description)).toContain(expanded);
    for (const { description } of rows) {
      vscode.showQuickPick.mockClear();
      vscode.selectedText.mockReturnValue(description);
      // Without a value, so that a rejected row fails here and does not wait for an input.
      const box = inputBox();
      box.show.mockImplementation(() => box.hide());
      await convert();
      expect(vscode.showQuickPick.mock.lastCall?.[0]).toEqual(rows);
    }
  });

  it.each(['1797332400\n1797332400', `a${' '.repeat(100)}b`])(
    'ignores a large or multiline selection',
    async selected => {
      startClock(settings);
      vscode.selectedText.mockReturnValue(selected);
      const box = inputBox();
      const done = convert();
      expect(box.value).toBe('');
      box.hide();
      await done;
    },
  );

  it('does not name the fallback zone after an unknown main zone', async () => {
    const supported = Intl.DateTimeFormat;
    // Stands for a zone which the extension lists but an older ICU does not know.
    vi.spyOn(Intl, 'DateTimeFormat').mockImplementation(function (locale, options) {
      if (options?.timeZone === 'America/Coyhaique') throw new RangeError('unknown zone');
      return new supported(locale, options);
    });
    startClock({ timeZone: 'America/Coyhaique' });
    vscode.selectedText.mockReturnValue('1797332400');
    await convert();
    expect(vscode.showQuickPick.mock.lastCall?.[0][0].label).not.toBe('Coyhaique');
    vi.mocked(Intl.DateTimeFormat).mockRestore();
  });
});
