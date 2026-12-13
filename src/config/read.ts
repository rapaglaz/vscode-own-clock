import * as vscode from 'vscode';
import { normalizeConfig } from './normalize';
import type { ClockConfig } from './types';

export const CONFIG_SECTION = 'ownClock';

// Normalization supplies every runtime setting, including defaults for missing values.
export const CONFIG_KEYS: readonly string[] = Object.keys(normalizeConfig({}));

export function readConfig(): ClockConfig {
  const section = vscode.workspace.getConfiguration(CONFIG_SECTION);
  const raw = Object.fromEntries(CONFIG_KEYS.map(key => [key, section.get<unknown>(key)]));
  return normalizeConfig(raw);
}
