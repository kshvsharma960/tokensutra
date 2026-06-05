# टोकनसूत्र · TokenSutra

> Sanskrit-powered token compression for Claude Code & OpenAI Codex  
> पाणिनि के लाघव सूत्र से प्रेरित — maximum meaning, minimum symbols

---

## What is this?

TokenSutra applies **Pāṇini's principle of brevity** (लाघव सूत्र) from the Aṣṭādhyāyī (~500 BCE) to modern LLM prompt compression. Just as Pāṇini encoded Sanskrit's entire grammar in ~4,000 compressed sūtras, TokenSutra compresses your code, prompts, and documents before sending to Claude or Codex — saving 15–40% of tokens.

---

## Files

```
tokenasutra/
├── package.json
├── shared/
│   └── engine.js               ← Core compression engine (import in your app)
├── claude-code-plugin/
│   ├── tokenasutra-claude.js   ← Claude Code CLI plugin
│   └── README.md
└── codex-plugin/
    └── tokenasutra-codex.js    ← OpenAI Codex CLI + middleware
```

---

## Quick Start

### Claude Code Plugin

```bash
# Compress a prompt
node tokenasutra-claude.js compress "Write a function that returns an array of objects" --mode=prompt

# Expand compressed text back to full English
node tokenasutra-claude.js expand "Write a fn that rets an arr of objs"

# Sanskrit mode (transliterated Sanskrit tokens)
```bash
# Compress using Sanskrit-inspired tokens
node tokenasutra-claude.js compress "Write a function that returns an array of objects" --mode=sanskrit
```

## Plugin Integration

These steps show how to add TokenSutra as a plugin/middleware in Claude Code and OpenAI Codex workflows.

- **As Codex/OpenAI middleware**: use the exported `createCompressedClient` from `tokenasutra-codex.js`.

```javascript
// In your app where you call OpenAI/Codex
const { createCompressedClient } = require('./tokenasutra-codex');
const openai = createCompressedClient(process.env.OPENAI_API_KEY, {
  model: 'gpt-4o', mode: 'auto', verbose: true, expandResponse: false
});

// Use `chat()` or `messages()` as drop-in replacements — prompts are auto-compressed.
const reply = await openai.chat('Write a sorted merge for two arrays');
console.log(reply);
```

- **As a CLAUDE Code pipeline plugin / CLI step**: add `tokenasutra-claude.js` as a preprocessing step that compresses large context before sending to Claude.

1. Place `tokenasutra-claude.js` in your project and make it executable.
2. Pipe context through it before sending to the Claude API or toolchain:

```bash
cat large-context.txt | node tokenasutra-claude.js pipe --mode=auto | your-claude-call --stdin
```

- **VS Code / Editor Integration**: enable auto-compress in extension settings (example for Codex editor):

Add to `.vscode/settings.json`:

```json
{
  "tokensutra.autoCompress": true,
  "tokensutra.mode": "auto",
  "tokensutra.verbose": true
}
```

- **Publishing / sharing as an npm package**:

1. Add a `package.json` with `main` pointing at `tokenasutra-codex.js`.
2. `npm publish` (or `npm pack`) and consumers can `npm install tokenasutra` and `require('tokenasutra')`.

These integration points are intentionally lightweight — let me know if you want me to add a small wrapper for a specific Claude SDK, publish-ready `package.json`, or a VS Code extension scaffold that automatically compresses editor selections.

## Publishing to npm

To publish TokenSutra as an npm package so others can `npm install tokenasutra`, follow these steps:

1. Choose a package name. If `tokenasutra` is taken, use a scoped name like `@yourname/tokenasutra` and update `package.json` `name` field.
2. Ensure `package.json` `version` is updated for each publish (semver).
3. Login to npm and publish:

```bash
# login (first-time)
npm login

# verify package locally
npm pack

# publish (public package)
npm publish --access public
```

Notes:
- The package root exports a simple API via `index.js` (`engine`, `codex`, `claude`).
- `files` in `package.json` include the `codex-plugin`, `claude-code-plugin`, and `shared` engine so consumers can `require('tokenasutra')` or use CLI bins.
- If you want me to publish for you, provide an npm username (or a scoped org) and confirm the desired `name` (e.g. `tokenasutra` or `@yourname/tokenasutra`). I can then:
  - Update `package.json` `name` and `version`.
  - Run `npm publish` (you must run `npm login` locally or share temporary publish access).

If you want automated publishing (CI on GitHub Actions), I can add a workflow that publishes on tags.

# Pipe a file through compression
cat my-system-prompt.txt | node tokenasutra-claude.js pipe --mode=auto

# Compress a file and save .sutra version
node tokenasutra-claude.js file context.txt --mode=code

# Show token stats without output
node tokenasutra-claude.js stats "your long prompt here"
```

**Add to your `CLAUDE.md`:**
```markdown
## Token Compression
Large context blocks should be pre-compressed with:
  node tokenasutra-claude.js pipe --mode=auto < context.txt
Compressed shorthand: fn=function, ret=return, ctx=context, impl=implementation
To expand: node tokenasutra-claude.js expand "<compressed text>"
```

---

### OpenAI Codex Plugin

#### As CLI
```bash
# Compress
node tokenasutra-codex.js compress "Write an implementation of quicksort" --mode=prompt

# Expand compressed → full English
node tokenasutra-codex.js expand "Write an impl of quicksort"

#### Sanskrit mode
```bash
# Compress using Sanskrit-inspired tokens
node tokenasutra-codex.js compress "Write an implementation of quicksort" --mode=sanskrit
```

# Direct compressed chat (needs API key)
node tokenasutra-codex.js chat "Explain the implementation of a binary search tree" \
  --key=sk-your-key-here --mode=prompt

# Print VS Code settings for Codex extension
node tokenasutra-codex.js config
```

#### As Middleware in your app
```javascript
const { createCompressedClient } = require('./codex-plugin/tokenasutra-codex');

const openai = createCompressedClient(process.env.OPENAI_API_KEY, {
  model: 'gpt-4o',
  mode: 'auto',      // auto-detect: code | prompt | doc
  verbose: true,     // log token savings to stderr
  expandResponse: false
});

// Simple chat — prompt is auto-compressed before sending
const reply = await openai.chat(
  "Write an implementation of a binary search tree with insert and search functions"
);
console.log(reply);

// Full messages array
const data = await openai.messages([
  { role: "system", content: "You are a helpful programming assistant." },
  { role: "user", content: "Explain the configuration options for Express middleware" }
]);

// Preview savings without sending
const stats = openai.preview("your long prompt here");
console.log(`Would save ${stats.saved} tokens (${stats.pct}%)`);

// Expand compressed text back to full English
const full = openai.expand("Write a fn that rets arr of obj w/ bool properties");
console.log(full);
// → "Write a function that returns array of object with boolean properties"
```

---

## Compression Modes

| Mode | Best For | Example |
|------|----------|---------|
| `code` | JS, Python, TS source | `function` → `fn`, `boolean` → `bool` |
| `prompt` | Natural language prompts | `implementation` → `impl`, `with` → `w/` |
| `doc` | Academic / technical docs | `approximately` → `approx.`, `Figure` → `Fig.` |
| `auto` | Everything (default) | Auto-detects based on content |

---

## Sanskrit Compression Principles (सूत्र)

| Compressed | Full English | Sanskrit Principle |
|------------|-------------|-------------------|
| `fn` | function | अनुबन्ध (marker) |
| `ret` | return | लोप (elision) |
| `impl` | implementation | संक्षेप (abbreviation) |
| `ctx` | context | प्रत्याहार (collection) |
| `w/` | with | समास (compound) |
| `&` | and | द्वन्द्व (dvandva compound) |
| `eg.` | for example | उदाहरण (example marker) |

---

## License

MIT — Use freely. Credit Pāṇini. Brought to life by KeshavSharma. thekeshavsharma.com
