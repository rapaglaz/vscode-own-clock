import * as vscode from 'vscode';
import type { ClockConfig } from '../config/types';
import { formatDateTime } from '../date-time/format';
import { parseFormatArgs, resolveCopyFormat } from './formats';

const COPY_MESSAGE_MS = 2_000;

export async function copyDateTime(config: ClockConfig, args: unknown): Promise<void> {
  const format = parseFormatArgs(args) ?? resolveCopyFormat(config.format, config.copyFormat);
  const text = formatDateTime(new Date(), { ...config, format });
  await vscode.env.clipboard.writeText(text);
  vscode.window.setStatusBarMessage(`Copied: ${text}`, COPY_MESSAGE_MS);
}
