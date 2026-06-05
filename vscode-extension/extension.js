const vscode = require('vscode');
const path = require('path');

// Require the codex plugin engine from the repo root
const sutra = require(path.join(__dirname, '..', 'codex-plugin', 'tokenasutra-codex'));

/** @param {vscode.ExtensionContext} context */
function activate(context) {
  const config = vscode.workspace.getConfiguration('tokensutra');

  let autoEnabled = config.get('autoCompress', false);

  const compressCmd = vscode.commands.registerCommand('tokenasutra.compressSelection', async () => {
    const editor = vscode.window.activeTextEditor;
    if (!editor) return vscode.window.showInformationMessage('No active editor.');
    const sel = editor.selection.isEmpty ? new vscode.Range(0,0,editor.document.lineCount,0) : editor.selection;
    const text = editor.document.getText(sel);
    const mode = config.get('mode', 'auto');
    const r = sutra.compress(text, mode);
    await editor.edit(edit => edit.replace(sel, r.text));
    vscode.window.showInformationMessage(`TokenSutra: compressed (${r.origTokens}→${r.compTokens}, -${r.pct}%)`);
  });

  const expandCmd = vscode.commands.registerCommand('tokenasutra.expandSelection', async () => {
    const editor = vscode.window.activeTextEditor;
    if (!editor) return vscode.window.showInformationMessage('No active editor.');
    const sel = editor.selection.isEmpty ? new vscode.Range(0,0,editor.document.lineCount,0) : editor.selection;
    const text = editor.document.getText(sel);
    const out = sutra.expand(text);
    await editor.edit(edit => edit.replace(sel, out));
    vscode.window.showInformationMessage('TokenSutra: expanded selection');
  });

  // Auto-compress on save
  const willSave = vscode.workspace.onWillSaveTextDocument(async (e) => {
    const cfg = vscode.workspace.getConfiguration('tokensutra');
    const enabled = cfg.get('autoCompress', autoEnabled);
    if (!enabled) return;
    const doc = e.document;
    const full = new vscode.Range(doc.positionAt(0), doc.positionAt(doc.getText().length));
    const mode = cfg.get('mode', 'auto');
    const r = sutra.compress(doc.getText(), mode);
    const edit = new vscode.WorkspaceEdit();
    edit.replace(doc.uri, full, r.text);
    e.waitUntil(vscode.workspace.applyEdit(edit));
  });

  const toggleCmd = vscode.commands.registerCommand('tokenasutra.toggleAutoCompress', async () => {
    const cfg = vscode.workspace.getConfiguration('tokensutra');
    const enabled = cfg.get('autoCompress', autoEnabled);
    await cfg.update('autoCompress', !enabled, vscode.ConfigurationTarget.Workspace);
    vscode.window.showInformationMessage(`TokenSutra: autoCompress ${!enabled ? 'enabled' : 'disabled'}`);
  });

  const statsCmd = vscode.commands.registerCommand('tokenasutra.showTokenStats', async () => {
    const editor = vscode.window.activeTextEditor;
    if (!editor) return vscode.window.showInformationMessage('No active editor.');
    const sel = editor.selection.isEmpty ? new vscode.Range(0,0,editor.document.lineCount,0) : editor.selection;
    const text = editor.document.getText(sel);
    const mode = config.get('mode', 'auto');
    const r = sutra.compress(text, mode);
    const orig = r.origTokens ?? r.origTokens;
    const comp = r.compTokens ?? r.compTokens;
    const saved = (typeof r.saved === 'number') ? r.saved : (typeof orig === 'number' && typeof comp === 'number' ? Math.max(0, orig - comp) : 0);
    const pct = (typeof r.pct === 'number') ? r.pct : (orig ? Math.round(((saved) / orig) * 100) : 0);

    const panel = vscode.window.createWebviewPanel(
      'tokenasutraStats',
      'TokenSutra: Token Stats',
      vscode.ViewColumn.One,
      { enableScripts: true }
    );

    const escapeHtml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const compressed = r.text || '';

    panel.webview.html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1" />
<style>body{font-family:Segoe UI,Arial;margin:16px;color:#ddd;background:#1e1e1e}h1{font-size:16px;margin:0 0 8px}pre{background:#252526;padding:12px;border-radius:4px;overflow:auto;white-space:pre-wrap}button{margin-right:8px}</style>
</head><body>
<h1>TokenSutra — Token Stats</h1>
<div><strong>Mode:</strong> ${escapeHtml(r.mode || mode)}</div>
<div><strong>Original:</strong> ${escapeHtml(orig)}</div>
<div><strong>Compressed:</strong> ${escapeHtml(comp)}</div>
<div><strong>Saved:</strong> ${escapeHtml(saved)} (${escapeHtml(pct)}%)</div>
<hr />
<div><strong>Compressed Text</strong></div>
<pre id="txt">${escapeHtml(compressed)}</pre>
<div style="margin-top:8px"><button id="copy">Copy Compressed</button><button id="insert">Insert Compressed</button><button id="close">Close</button></div>
<script>
  const vscode = acquireVsCodeApi();
  document.getElementById('copy').addEventListener('click', ()=>{
    const t = document.getElementById('txt').innerText;
    vscode.postMessage({ command: 'copy', text: t });
  });
  document.getElementById('insert').addEventListener('click', ()=>{
    const t = document.getElementById('txt').innerText;
    vscode.postMessage({ command: 'insert', text: t });
  });
  document.getElementById('close').addEventListener('click', ()=>{ vscode.postMessage({ command: 'close' }); });
</script>
</body></html>`;

    panel.webview.onDidReceiveMessage(async msg => {
      if (msg.command === 'copy') {
        await vscode.env.clipboard.writeText(msg.text || '');
        vscode.window.showInformationMessage('TokenSutra: compressed text copied to clipboard');
      } else if (msg.command === 'insert') {
        const ed = vscode.window.activeTextEditor;
        if (!ed) return vscode.window.showInformationMessage('No active editor to insert into');
        await ed.edit(edit => edit.replace(ed.selection.isEmpty ? new vscode.Range(0,0,ed.document.lineCount,0) : ed.selection, msg.text || ''));
        vscode.window.showInformationMessage('TokenSutra: inserted compressed text');
      } else if (msg.command === 'close') {
        panel.dispose();
      }
    });
  });

  context.subscriptions.push(compressCmd, expandCmd, toggleCmd, statsCmd, willSave);
}

function deactivate() {}

module.exports = { activate, deactivate };
