const assert = require('node:assert/strict');
const vscode = require('vscode');
const metadata = require('../package.json');
const contributes = require('../manifest/contributes.json');

exports.run = async function run() {
  assert.equal('^' + vscode.version, metadata.engines.vscode);
  const extension = vscode.extensions.getExtension(`${metadata.publisher}.${metadata.name}`);
  assert.ok(extension, 'Own Clock is missing from the Extension Host');
  await extension.activate();
  assert.ok(extension.isActive);
  assert.equal(vscode.workspace.getConfiguration('ownClock').get('format'), 'time');

  const commands = await vscode.commands.getCommands(true);
  for (const { command } of contributes.commands) {
    assert.ok(commands.includes(command), `Missing command: ${command}`);
  }
  await vscode.commands.executeCommand('ownClock.toggle');
  await vscode.commands.executeCommand('ownClock.toggle');

  const document = await vscode.workspace.openTextDocument({ content: '' });
  await vscode.window.showTextDocument(document);
  await vscode.commands.executeCommand('ownClock.insert', { format: 'YYYY-MM-DD' });
  assert.match(document.getText(), /^\d{4}-\d{2}-\d{2}$/);
  await vscode.commands.executeCommand('undo');
  console.log(`Own Clock passed Extension Host checks in VS Code ${vscode.version}.`);
};
