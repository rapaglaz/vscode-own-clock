import * as vscode from 'vscode';

const COPY_MESSAGE_MS = 2_000;

export async function copyText(text: string): Promise<void> {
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
