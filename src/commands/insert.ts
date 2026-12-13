import * as vscode from 'vscode';
import type { ClockConfig } from '../config/types';
import { formatDateTime } from '../date-time/format';
import { insertSections, parseFormatArgs, parseStoredFormat } from './formats';

const LAST_CUSTOM_FORMAT_KEY = 'ownClock.lastCustomFormat';

export async function insertDateTime(
  config: ClockConfig,
  state: vscode.Memento,
  args: unknown,
): Promise<void> {
  const editor = vscode.window.activeTextEditor;
  if (editor === undefined) {
    vscode.window.showWarningMessage('Own Clock: open a text editor to insert the date and time.');
    return;
  }
  const { format: requested, timeZone } = parseFormatArgs(args);
  const options = timeZone ? { ...config, timeZone } : config;
  const format = requested ?? (await pickInsertFormat(options, state));
  if (format === undefined) {
    return;
  }
  // Formatted now and not when the QuickPick opened, so that a long open QuickPick never
  // inserts an old time. The preview can differ by one minute or second.
  const text = formatDateTime(new Date(), { ...options, format });
  if (text === '') {
    void vscode.window.showWarningMessage('Own Clock: the date format produced no text.');
    return;
  }
  let applied: boolean;
  try {
    applied = await editor.edit(builder => {
      for (const selection of editor.selections) {
        builder.replace(selection, text);
      }
    });
  } catch {
    applied = false;
  }
  if (!applied) {
    void vscode.window.showWarningMessage('Own Clock: could not insert the date and time.');
  }
}

type FormatItem = vscode.QuickPickItem & {
  /** Undefined for the separator and for the item which opens the input of a custom format. */
  format?: string;
  custom?: true;
};

async function pickInsertFormat(
  config: ClockConfig,
  state: vscode.Memento,
): Promise<string | undefined> {
  const now = new Date();
  // The format is in the second line, because previews have different lengths and a format
  // directly after the preview starts at a different position in every row.
  const toItem = (format: string): FormatItem => ({
    label: formatDateTime(now, { ...config, format }),
    detail: format,
    format,
  });
  const separator = (label: string): FormatItem => ({
    label,
    kind: vscode.QuickPickItemKind.Separator,
  });
  const sections = insertSections(config.format, config.insertFormats);
  const items: FormatItem[] = [
    separator('Clock'),
    toItem(sections.clock),
    ...(sections.formats.length > 0 ? [separator('Formats'), ...sections.formats.map(toItem)] : []),
    separator(''),
    {
      label: '$(edit) Custom format…',
      detail: 'Type a preset or a pattern',
      custom: true,
    },
  ];
  const picked = await vscode.window.showQuickPick(items, {
    title: 'Insert Date and Time',
    placeHolder: 'Select a format',
    matchOnDetail: true,
  });
  return picked?.custom === true ? promptCustomFormat(config, state) : picked?.format;
}

async function promptCustomFormat(
  config: ClockConfig,
  state: vscode.Memento,
): Promise<string | undefined> {
  const initial = parseStoredFormat(state.get(LAST_CUSTOM_FORMAT_KEY)) ?? config.format;
  const value = await vscode.window.showInputBox({
    title: 'Insert Date and Time',
    prompt: 'Preset or pattern, for example DD.MM.YYYY or [KW] W',
    value: initial,
    valueSelection: [0, initial.length],
    validateInput: input => {
      const preview =
        input.trim() === '' ? '' : formatDateTime(new Date(), { ...config, format: input });
      return preview === ''
        ? {
            message: 'Type a preset or a pattern that produces text.',
            severity: vscode.InputBoxValidationSeverity.Error,
          }
        : {
            message: `Preview: ${preview}`,
            severity: vscode.InputBoxValidationSeverity.Info,
          };
    },
  });
  const format = parseStoredFormat(value);
  if (format !== undefined) {
    try {
      await state.update(LAST_CUSTOM_FORMAT_KEY, format);
    } catch (error) {
      console.warn('Own Clock: could not save the last custom format.', error);
    }
  }
  return format;
}
