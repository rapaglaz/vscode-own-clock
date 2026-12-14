import * as vscode from 'vscode';
import { normalizeConfig } from './normalize';
import type { ClockConfig } from './types';

export const CONFIG_SECTION = 'ownClock';

export const ZONE_KEY = 'timeZones';

export const CONFIG_KEYS: readonly string[] = Object.keys(normalizeConfig({}));

export function readConfig(resource?: vscode.Uri): ClockConfig {
  const section = vscode.workspace.getConfiguration(CONFIG_SECTION, resource);
  const raw = Object.fromEntries(CONFIG_KEYS.map(key => [key, section.get<unknown>(key)]));
  return normalizeConfig(raw);
}
