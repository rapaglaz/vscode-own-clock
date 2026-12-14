import * as vscode from 'vscode';

export function validateFormat(input: string, preview: (format: string) => string) {
  const text = input.trim() === '' ? '' : preview(input);
  return text.trim() === ''
    ? {
        message: 'Type a preset or a pattern that produces text.',
        severity: vscode.InputBoxValidationSeverity.Error,
      }
    : { message: `Preview: ${text}`, severity: vscode.InputBoxValidationSeverity.Info };
}
