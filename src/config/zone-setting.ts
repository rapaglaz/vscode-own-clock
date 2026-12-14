import * as vscode from 'vscode';
import { ZONE_KEY } from './read';

/** Edit the most specific explicit list, including an empty one. Never overwrite an invalid value. */
export function readZoneSetting(section: vscode.WorkspaceConfiguration) {
  const values = section.inspect(ZONE_KEY);
  const { WorkspaceFolder, Workspace, Global } = vscode.ConfigurationTarget;
  for (const [target, entries] of [
    [WorkspaceFolder, values?.workspaceFolderValue],
    [Workspace, values?.workspaceValue],
    [Global, values?.globalValue],
  ] as const) {
    if (entries !== undefined)
      return { target, entries: Array.isArray(entries) ? entries : undefined };
  }
  return { target: Global, entries: [] };
}
