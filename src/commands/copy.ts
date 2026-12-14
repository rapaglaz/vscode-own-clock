import * as vscode from 'vscode';
import type { ClockConfig } from '../config/types';
import { formatDateTime } from '../date-time/format';
import { parseFormatArgs, resolveCopyFormat } from './formats';

const COPY_MESSAGE_MS = 2_000;

export async function copyDateTime(config: ClockConfig, args: unknown): Promise<void> {
  const { format: requested, timeZone } = parseFormatArgs(args);
  const format = requested ?? resolveCopyFormat(config.format, config.copyFormat);
  const text = formatDateTime(new Date(), {
    ...config,
    format,
    timeZone: timeZone ?? config.timeZone,
  });
  if (text.trim() === '') {
    void vscode.window.showWarningMessage('Own Clock: the date format produced no text.');
    return;
  }
  try {
    await vscode.env.clipboard.writeText(text);
  } catch {
    void vscode.window.showWarningMessage(
      'Own Clock: could not copy the date and time to the clipboard.',
    );
    return;
  }
  vscode.window.setStatusBarMessage(`Copied: ${text}`, COPY_MESSAGE_MS);
}
