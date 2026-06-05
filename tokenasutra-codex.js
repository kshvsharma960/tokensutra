#!/usr/bin/env node
/**
 * टोकनसूत्र — TokenSutra for OpenAI Codex / ChatGPT API
 * ─────────────────────────────────────────────────────────
 * Drop-in middleware that compresses prompts before sending to
 * OpenAI's Codex, GPT-4, or any OpenAI-compatible endpoint.
 *
 * INSTALL:
 *   npm install  (or: no deps — works standalone)
 *   Save as tokenasutra-codex.js in your project.
 *
 * USAGE AS MIDDLEWARE:
 *   const { createCompressedClient } = require('./tokenasutra-codex');
 *   const openai = createCompressedClient(process.env.OPENAI_API_KEY);
 *   const res = await openai.chat("Write a sorting algorithm in Python");
 *
 * USAGE AS CLI:
 *   node tokenasutra-codex.js compress "your prompt"
 *   node tokenasutra-codex.js expand "compressed text"
 *   node tokenasutra-codex.js chat "your prompt" --key=sk-...
 *   node tokenasutra-codex.js pipe < prompt.txt
 *
 * CODEX EDITOR EXTENSION (VS Code):
 *   Add to .vscode/settings.json:
 *   { "tokensutra.autoCompress": true, "tokensutra.mode": "auto" }
 */

"use strict";

// ── Compression Engine ────────────────────────────────────────────────────────

const SUTRAS = {
  code: [
    { from: /\bfunction\b/g,        to: "fn" },
    { from: /\breturn\b/g,          to: "ret" },
    { from: /\bconst\b/g,           to: "c" },
    { from: /\blet\b/g,             to: "l" },
    { from: /\bcallback\b/g,        to: "cb" },
    { from: /\brequire\b/g,         to: "req" },
    { from: /\bresponse\b/g,        to: "res" },
    { from: /\berror\b/g,           to: "err" },
    { from: /\bstring\b/g,          to: "str" },
    { from: /\barray\b/g,           to: "arr" },
    { from: /\bobject\b/g,          to: "obj" },
    { from: /\binteger\b/g,         to: "int" },
    { from: /\bboolean\b/g,         to: "bool" },
    { from: /\bmessage\b/g,         to: "msg" },
    { from: /\btemplate\b/g,        to: "tmpl" },
    { from: /\bconfiguration\b/g,   to: "cfg" },
    { from: /\butilities\b/g,       to: "utils" },
    { from: /\bdocument\b/g,        to: "doc" },
    { from: /\bparameter\b/g,       to: "prm" },
    { from: /async\s+function/g,    to: "a-fn" },
    { from: /\bimport\b/g,          to: "imp" },
    { from: /\bexport\b/g,          to: "exp" },
    { from: /\bdefault\b/g,         to: "def" },
    { from: /[ \t]{2,}/g,           to: " " },
    { from: /\n{3,}/g,              to: "\n\n" },
  ],
  prompt: [
    { from: /\bimplementation\b/gi, to: "impl" },
    { from: /\bexample\b/gi,        to: "ex" },
    { from: /\brequirements\b/gi,   to: "reqs" },
    { from: /\bspecification\b/gi,  to: "spec" },
    { from: /\bcontext\b/gi,        to: "ctx" },
    { from: /\blanguage\b/gi,       to: "lang" },
    { from: /\bfeatures\b/gi,       to: "feats" },
    { from: /\bfunctionality\b/gi,  to: "func" },
    { from: /\bsystem\b/gi,         to: "sys" },
    { from: /\bapplication\b/gi,    to: "app" },
    { from: /\binformation\b/gi,    to: "info" },
    { from: /\bdescription\b/gi,    to: "desc" },
    { from: /\bwithout\b/gi,        to: "w/o" },
    { from: /\bwith\b/gi,           to: "w/" },
    { from: / and /gi,              to: " & " },
    { from: /\bplease\b/gi,         to: "plz" },
    { from: /\bconfiguration\b/gi,  to: "cfg" },
    { from: /[ \t]{2,}/g,           to: " " },
    { from: /\n{3,}/g,              to: "\n\n" },
  ],
  doc: [
    { from: /\bsee also\b/gi,       to: "cf." },
    { from: /\bfor example\b/gi,    to: "eg." },
    { from: /\bthat is\b/gi,        to: "ie." },
    { from: /\band others\b/gi,     to: "et al." },
    { from: /\bapproximately\b/gi,  to: "approx." },
    { from: /\bmaximum\b/gi,        to: "max" },
    { from: /\bminimum\b/gi,        to: "min" },
    { from: /\baverage\b/gi,        to: "avg" },
    { from: /\bnumber\b/gi,         to: "num" },
    { from: /\bFigure\b/g,          to: "Fig." },
    { from: /\bsection\b/gi,        to: "sec." },
    { from: /\bparagraph\b/gi,      to: "para." },
    { from: /\bdefinition\b/gi,     to: "def." },
    { from: /\breference\b/gi,      to: "ref." },
    { from: /\bintroduction\b/gi,   to: "intro." },
    { from: /[ \t]{2,}/g,           to: " " },
    { from: /\n{3,}/g,              to: "\n\n" },
  ]
};

const EXPAND_MAP = [
  ["a-fn","async function"],["et al.","and others"],["approx.","approximately"],
  ["intro.","introduction"],["Fig.","Figure"],["sec.","section"],
  ["para.","paragraph"],["def.","definition"],["ref.","reference"],
  ["impl","implementation"],["reqs","requirements"],["spec","specification"],
  ["feats","features"],["func","functionality"],["tmpl","template"],
  ["utils","utilities"],["bool","boolean"],["cfg","configuration"],
  ["info","information"],["desc","description"],["lang","language"],
  ["eg.","for example"],["ie.","that is"],["cf.","see also"],
  ["w/o","without"],["w/","with"],[" & "," and "],["prm","parameter"],
  ["imp","import"],["exp","export"],["msg","message"],["arr","array"],
  ["obj","object"],["str","string"],["int","integer"],["err","error"],
  ["ret","return"],["res","response"],["req","require"],["ctx","context"],
  ["sys","system"],["app","application"],["avg","average"],["max","maximum"],
  ["min","minimum"],["num","number"],["doc","document"],["plz","please"],
  ["cb","callback"],["ex","example"],["fn","function"],
];

function estimateTokens(t) { return Math.ceil((t || "").length / 4); }

function autoMode(text) {
  if (/\b(function|const|let|var|return|import|export|class|async|await|=>)\b/.test(text)) return "code";
  if (/\b(Figure|section|paragraph|reference|approximately|definition)\b/i.test(text)) return "doc";
  return "prompt";
}

function compress(text, mode = "auto") {
  if (mode === "auto") mode = autoMode(text);
  const rules = SUTRAS[mode] || SUTRAS.prompt;
  let out = text;
  for (const r of rules) out = out.replace(r.from, r.to);
  const ot = estimateTokens(text), ct = estimateTokens(out);
  return {
    text: out, mode,
    origTokens: ot, compTokens: ct,
    saved: Math.max(0, ot - ct),
    pct: ot > 0 ? Math.round(((ot - ct) / ot) * 100) : 0
  };
}

function expand(text) {
  let out = text;
  for (const [s, f] of EXPAND_MAP) {
    out = out.replace(new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g"), f);
  }
  return out;
}

// ── OpenAI Codex Middleware Client ───────────────────────────────────────────

/**
 * Creates a compressed OpenAI-compatible client.
 * Automatically compresses all prompts before sending.
 *
 * @param {string} apiKey - OpenAI API key
 * @param {object} opts - Options
 * @param {string} opts.baseURL - API base URL (default: https://api.openai.com/v1)
 * @param {string} opts.model - Model to use (default: gpt-4o)
 * @param {string} opts.mode - Compression mode: code|prompt|doc|auto
 * @param {boolean} opts.verbose - Log compression stats
 * @param {boolean} opts.expandResponse - Auto-expand compressed terms in responses
 */
function createCompressedClient(apiKey, opts = {}) {
  const {
    baseURL = "https://api.openai.com/v1",
    model   = "gpt-4o",
    mode    = "auto",
    verbose = false,
    expandResponse = false
  } = opts;

  async function callAPI(messages, extraOpts = {}) {
    // Compress all user messages
    const compressed = messages.map(m => {
      if (m.role !== "user") return m;
      const r = compress(m.content, mode);
      if (verbose) {
        console.error(`[TokenSutra] ${r.origTokens}→${r.compTokens} tokens (-${r.pct}%) [${r.mode}]`);
      }
      return { ...m, content: r.text };
    });

    const body = {
      model: extraOpts.model || model,
      messages: compressed,
      ...extraOpts
    };

    const res = await fetch(`${baseURL}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`
      },
      body: JSON.stringify(body)
    });

    if (!res.ok) {
      const err = await res.text();
      throw new Error(`OpenAI API error ${res.status}: ${err}`);
    }

    const data = await res.json();
    let responseText = data.choices?.[0]?.message?.content || "";

    if (expandResponse) responseText = expand(responseText);

    return { ...data, _sutra: { compressed, mode } };
  }

  return {
    /**
     * Simple chat: single user message → response string
     */
    async chat(userMessage, extraOpts = {}) {
      const data = await callAPI([{ role: "user", content: userMessage }], extraOpts);
      return data.choices?.[0]?.message?.content || "";
    },

    /**
     * Full messages array → raw API response
     */
    async messages(msgs, extraOpts = {}) {
      return callAPI(msgs, extraOpts);
    },

    /**
     * Compress only (no API call) — useful for inspection
     */
    compress(text, m) { return compress(text, m || mode); },

    /**
     * Expand compressed text back to full English
     */
    expand(text) { return expand(text); },

    /**
     * Estimate token savings before sending
     */
    preview(text) {
      const r = compress(text, mode);
      return { original: r.origTokens, compressed: r.compTokens, saved: r.saved, pct: r.pct };
    }
  };
}

// ── VS Code / Codex Extension Config ─────────────────────────────────────────

const VSCODE_SETTINGS = {
  "tokensutra.autoCompress": true,
  "tokensutra.mode": "auto",
  "tokensutra.verbose": true,
  "tokensutra.expandResponse": false,
  "tokensutra.showStats": true
};

// ── CLI ───────────────────────────────────────────────────────────────────────

const RESET="\x1b[0m",BOLD="\x1b[1m",DIM="\x1b[2m",
      AMBER="\x1b[38;5;172m",GREEN="\x1b[32m",CYAN="\x1b[36m";

function banner() {
  console.error(`${AMBER}${BOLD}
  ████████╗ ██████╗ ██╗  ██╗███████╗███╗  ██╗
     ██╔══╝██╔═══██╗██║ ██╔╝██╔════╝████╗ ██║
     ██║   ██║   ██║█████╔╝ █████╗  ██╔██╗██║
     ██║   ██║   ██║██╔═██╗ ██╔══╝  ██║╚████║
     ██║   ╚██████╔╝██║  ██╗███████╗██║  ███║
     ╚═╝    ╚═════╝ ╚═╝  ╚═╝╚══════╝╚═╝  ╚══╝
${RESET}${DIM}  टोकनसूत्र · Sanskrit Token Compression · Codex Plugin${RESET}
`);
}

async function readStdin() {
  return new Promise(resolve => {
    if (process.stdin.isTTY) return resolve("");
    let d = ""; process.stdin.setEncoding("utf8");
    process.stdin.on("data", c => d += c);
    process.stdin.on("end", () => resolve(d));
  });
}

async function main() {
  const args = process.argv.slice(2);
  const cmd  = args[0] || "help";
  const modeArg = (args.find(a => a.startsWith("--mode=")) || "").replace("--mode=","") || "auto";
  const keyArg  = (args.find(a => a.startsWith("--key=")) || "").replace("--key=","")  || process.env.OPENAI_API_KEY;

  switch (cmd) {
    case "compress": {
      banner();
      const text = args[1] || await readStdin();
      const r = compress(text, modeArg);
      console.error(`${DIM}  mode:${RESET} ${CYAN}${r.mode}${RESET}  ${DIM}tokens:${RESET} ${r.origTokens} → ${GREEN}${r.compTokens}${RESET} (${GREEN}-${r.pct}%${RESET})`);
      process.stdout.write(r.text);
      break;
    }
    case "expand": {
      banner();
      const text = args[1] || await readStdin();
      console.error(`${DIM}  Expanding compressed text → full English${RESET}`);
      process.stdout.write(expand(text));
      break;
    }
    case "pipe": {
      const text = await readStdin();
      const r = compress(text, modeArg);
      console.error(`${DIM}[TokenSutra] ${r.origTokens}→${r.compTokens} tokens (-${r.pct}%) [${r.mode}]${RESET}`);
      process.stdout.write(r.text);
      break;
    }
    case "chat": {
      banner();
      if (!keyArg) { console.error("Provide --key=sk-... or set OPENAI_API_KEY"); process.exit(1); }
      const prompt = args[1] || await readStdin();
      const client = createCompressedClient(keyArg, { mode: modeArg, verbose: true });
      const resp = await client.chat(prompt);
      console.log(resp);
      break;
    }
    case "config": {
      banner();
      console.log(`${BOLD}VS Code settings.json snippet:${RESET}`);
      console.log(JSON.stringify(VSCODE_SETTINGS, null, 2));
      break;
    }
    default: {
      banner();
      console.log(`${BOLD}Usage:${RESET}
  node tokenasutra-codex.js compress "text"    [--mode=code|prompt|doc|auto]
  node tokenasutra-codex.js expand   "text"
  node tokenasutra-codex.js pipe               [--mode=auto]  < input.txt
  node tokenasutra-codex.js chat     "prompt"  [--key=sk-...] [--mode=auto]
  node tokenasutra-codex.js config             (print VS Code settings)

${BOLD}As middleware in your app:${RESET}
  const { createCompressedClient } = require('./tokenasutra-codex');
  const openai = createCompressedClient(process.env.OPENAI_API_KEY, {
    model: 'gpt-4o',
    mode: 'auto',
    verbose: true
  });
  const reply = await openai.chat("Write a binary search in Python");
`);
    }
  }
}

if (require.main === module) main().catch(e => { console.error(e); process.exit(1); });

module.exports = { compress, expand, estimateTokens, autoMode, createCompressedClient, SUTRAS, EXPAND_MAP };
