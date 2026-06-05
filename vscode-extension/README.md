# TokenSutra VS Code Extension (Minimal)

This minimal extension provides commands to compress/expand the current selection or entire document and optionally auto-compress on save.

Commands:
- `TokenSutra: Compress Selection` — compress active selection (or whole doc if no selection).
- `TokenSutra: Expand Selection` — expand compressed tokens back to full English.
- `TokenSutra: Toggle Auto-Compress on Save` — enable/disable auto compressing of files on save (workspace setting `tokensutra.autoCompress`).

Install for local testing:
1. From the `vscode-extension` folder run: `vsce package` (install `vsce` if needed).
2. Install the generated `.vsix` in VS Code: `code --install-extension tokenasutra-vscode-0.1.0.vsix`.

Notes:
- The extension uses the repository's `codex-plugin/tokenasutra-codex.js` functions. Keep the extension inside the repo for this to work, or publish the core package first.
- Configuration: `.vscode/settings.json` keys: `tokensutra.mode`, `tokensutra.autoCompress`, `tokensutra.verbose`.
