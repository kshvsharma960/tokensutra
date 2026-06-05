#!/usr/bin/env node
/**
 * टोकनसूत्र — TokenSutra for Claude Code
 * ─────────────────────────────────────────
 * A Sanskrit-inspired token compression plugin for Claude Code.
 * Pāṇini's लाघव सूत्र: maximum meaning, minimum symbols.
 *
 * INSTALL:
 *   Save as tokenasutra-claude.js in your project root.
 *   Make executable: chmod +x tokenasutra-claude.js
 *
 * USAGE:
 *   node tokenasutra-claude.js compress "your text" [--mode=code|prompt|doc]
 *   node tokenasutra-claude.js expand "compressed text"
 *   node tokenasutra-claude.js pipe [--mode=auto] < input.txt
 *   node tokenasutra-claude.js stats "your text"
 *   node tokenasutra-claude.js file path/to/file.txt [--mode=code]
 *
 * CLAUDE.md INTEGRATION:
 *   Add to your CLAUDE.md:
 *   "Run large context through: node tokenasutra-claude.js pipe --mode=auto"
 */

"use strict";

const fs   = require("fs");
const path = require("path");
const readline = require("readline");

// ── Inline engine (no external deps) ────────────────────────────────────────

const SUTRAS = {
  code: [
    { from: /\bfunction\b/g,        to: "fn" },
    { from: /\breturn\b/g,           to: "ret" },
    { from: /\bconst\b/g,            to: "c" },
    { from: /\blet\b/g,              to: "l" },
    { from: /\bcallback\b/g,         to: "cb" },
    { from: /\brequire\b/g,          to: "req" },
    { from: /\bresponse\b/g,         to: "res" },
    { from: /\berror\b/g,            to: "err" },
    { from: /\bstring\b/g,           to: "str" },
    { from: /\barray\b/g,            to: "arr" },
    { from: /\bobject\b/g,           to: "obj" },
    { from: /\binteger\b/g,          to: "int" },
    { from: /\bboolean\b/g,          to: "bool" },
    { from: /\bmessage\b/g,          to: "msg" },
    { from: /\btemplate\b/g,         to: "tmpl" },
    { from: /\bconfiguration\b/g,    to: "cfg" },
    { from: /\butilities\b/g,        to: "utils" },
    { from: /\bdocument\b/g,         to: "doc" },
    { from: /\bparameter\b/g,        to: "prm" },
    { from: /async\s+function/g,     to: "a-fn" },
    { from: /\bimport\b/g,           to: "imp" },
    { from: /\bexport\b/g,           to: "exp" },
    { from: /\bdefault\b/g,          to: "def" },
    { from: /[ \t]{2,}/g,            to: " " },
    { from: /\n{3,}/g,               to: "\n\n" },
  ],
  prompt: [
    { from: /\bimplementation\b/gi,  to: "impl" },
    { from: /\bexample\b/gi,         to: "ex" },
    { from: /\brequirements\b/gi,    to: "reqs" },
    { from: /\bspecification\b/gi,   to: "spec" },
    { from: /\bcontext\b/gi,         to: "ctx" },
    { from: /\blanguage\b/gi,        to: "lang" },
    { from: /\bfeatures\b/gi,        to: "feats" },
    { from: /\bfunctionality\b/gi,   to: "func" },
    { from: /\bsystem\b/gi,          to: "sys" },
    { from: /\bapplication\b/gi,     to: "app" },
    { from: /\binformation\b/gi,     to: "info" },
    { from: /\bdescription\b/gi,     to: "desc" },
    { from: /\bwithout\b/gi,         to: "w/o" },
    { from: /\bwith\b/gi,            to: "w/" },
    { from: / and /gi,               to: " & " },
    { from: /\bplease\b/gi,          to: "plz" },
    { from: /\bconfiguration\b/gi,   to: "cfg" },
    { from: /[ \t]{2,}/g,            to: " " },
    { from: /\n{3,}/g,               to: "\n\n" },
  ],
  doc: [
    { from: /\bsee also\b/gi,        to: "cf." },
    { from: /\bfor example\b/gi,     to: "eg." },
    { from: /\bthat is\b/gi,         to: "ie." },
    { from: /\band others\b/gi,      to: "et al." },
    { from: /\bapproximately\b/gi,   to: "approx." },
    { from: /\bmaximum\b/gi,         to: "max" },
    { from: /\bminimum\b/gi,         to: "min" },
    { from: /\baverage\b/gi,         to: "avg" },
    { from: /\bnumber\b/gi,          to: "num" },
    { from: /\bFigure\b/g,           to: "Fig." },
    { from: /\bsection\b/gi,         to: "sec." },
    { from: /\bparagraph\b/gi,       to: "para." },
    { from: /\bdefinition\b/gi,      to: "def." },
    { from: /\breference\b/gi,       to: "ref." },
    { from: /\bintroduction\b/gi,    to: "intro." },
    { from: /[ \t]{2,}/g,            to: " " },
    { from: /\n{3,}/g,               to: "\n\n" },
  ]
};

const EXPAND_MAP = [
  // longest first to avoid partial matches
  ["a-fn",     "async function"],
  ["et al.",   "and others"],
  ["approx.",  "approximately"],
  ["intro.",   "introduction"],
  ["Fig.",     "Figure"],
  ["sec.",     "section"],
  ["para.",    "paragraph"],
  ["def.",     "definition"],
  ["ref.",     "reference"],
  ["impl",     "implementation"],
  ["reqs",     "requirements"],
  ["spec",     "specification"],
  ["feats",    "features"],
  ["func",     "functionality"],
  ["tmpl",     "template"],
  ["utils",    "utilities"],
  ["bool",     "boolean"],
  ["cfg",      "configuration"],
  ["info",     "information"],
  ["desc",     "description"],
  ["lang",     "language"],
  ["eg.",      "for example"],
  ["ie.",      "that is"],
  ["cf.",      "see also"],
  ["w/o",      "without"],
  ["w/",       "with"],
  [" & ",      " and "],
  ["prm",      "parameter"],
  ["imp",      "import"],
  ["exp",      "export"],
  ["msg",      "message"],
  ["arr",      "array"],
  ["obj",      "object"],
  ["str",      "string"],
  ["int",      "integer"],
  ["err",      "error"],
  ["ret",      "return"],
  ["res",      "response"],
  ["req",      "require"],
  ["ctx",      "context"],
  ["sys",      "system"],
  ["app",      "application"],
  ["avg",      "average"],
  ["max",      "maximum"],
  ["min",      "minimum"],
  ["num",      "number"],
  ["doc",      "document"],
  ["plz",      "please"],
  ["cb",       "callback"],
  ["ex",       "example"],
  ["fn",       "function"],
  ["\u2022 c ", " const "],
  ["\u2022 l ", " let "],
];

function estimateTokens(t) { return Math.ceil((t || "").length / 4); }

function autoMode(text) {
  if (/\b(function|const|let|var|return|import|export|class|async|await|=>)\b/.test(text)) return "code";
  if (/\b(Figure|section|paragraph|reference|approximately|definition)\b/i.test(text)) return "doc";
  return "prompt";
}

function compress(text, mode) {
  if (mode === "auto") mode = autoMode(text);
  const rules = SUTRAS[mode] || SUTRAS.prompt;
  let out = text;
  for (const r of rules) out = out.replace(r.from, r.to);
  const ot = estimateTokens(text), ct = estimateTokens(out);
  return { text: out, origTokens: ot, compTokens: ct, saved: Math.max(0, ot - ct), pct: ot > 0 ? Math.round(((ot - ct) / ot) * 100) : 0, mode };
}

function expand(text) {
  let out = text;
  for (const [short, full] of EXPAND_MAP) {
    const esc = short.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    out = out.replace(new RegExp(esc, "g"), full);
  }
  return out;
}

// ── CLI ─────────────────────────────────────────────────────────────────────

const RESET = "\x1b[0m", BOLD = "\x1b[1m", DIM = "\x1b[2m",
      AMBER = "\x1b[38;5;172m", GREEN = "\x1b[32m", CYAN = "\x1b[36m";

function banner() {
  console.error(`${AMBER}${BOLD}
  ████████╗ ██████╗ ██╗  ██╗███████╗███╗  ██╗
     ██╔══╝██╔═══██╗██║ ██╔╝██╔════╝████╗ ██║
     ██║   ██║   ██║█████╔╝ █████╗  ██╔██╗██║
     ██║   ██║   ██║██╔═██╗ ██╔══╝  ██║╚████║
     ██║   ╚██████╔╝██║  ██╗███████╗██║  ███║
     ╚═╝    ╚═════╝ ╚═╝  ╚═╝╚══════╝╚═╝  ╚══╝
${RESET}${DIM}  टोकनसूत्र · Sanskrit Token Compression · Claude Code Plugin${RESET}
`);
}

function printStats(r) {
  console.error(`${DIM}  mode:${RESET} ${CYAN}${r.mode}${RESET}  ${DIM}original:${RESET} ${r.origTokens} tokens  ${DIM}compressed:${RESET} ${GREEN}${r.compTokens}${RESET} tokens  ${DIM}saved:${RESET} ${GREEN}${r.saved} (${r.pct}%)${RESET}`);
}

async function readStdin() {
  return new Promise(resolve => {
    let data = "";
    if (process.stdin.isTTY) return resolve("");
    process.stdin.setEncoding("utf8");
    process.stdin.on("data", c => data += c);
    process.stdin.on("end", () => resolve(data));
  });
}

async function main() {
  const args = process.argv.slice(2);
  const cmd  = args[0] || "help";
  const modeArg = (args.find(a => a.startsWith("--mode=")) || "").replace("--mode=", "") || "auto";

  switch (cmd) {
    case "compress": {
      banner();
      const text = args[1] || await readStdin();
      if (!text.trim()) { console.error("No input."); process.exit(1); }
      const r = compress(text, modeArg);
      printStats(r);
      process.stdout.write(r.text);
      break;
    }
    case "expand": {
      banner();
      const text = args[1] || await readStdin();
      if (!text.trim()) { console.error("No input."); process.exit(1); }
      const expanded = expand(text);
      console.error(`${DIM}  Expanded compressed → full English${RESET}`);
      process.stdout.write(expanded);
      break;
    }
    case "pipe": {
      const text = await readStdin();
      if (!text.trim()) { console.error("No stdin input."); process.exit(1); }
      const r = compress(text, modeArg);
      printStats(r);
      process.stdout.write(r.text);
      break;
    }
    case "stats": {
      banner();
      const text = args[1] || await readStdin();
      const r = compress(text, modeArg);
      console.log(`\n${BOLD}Token Analysis${RESET}`);
      console.log(`  Original  : ${r.origTokens} tokens`);
      console.log(`  Compressed: ${GREEN}${r.compTokens}${RESET} tokens`);
      console.log(`  Saved     : ${GREEN}${r.saved} tokens (${r.pct}%)${RESET}`);
      console.log(`  Ratio     : ${(r.compTokens / r.origTokens).toFixed(3)}x`);
      console.log(`  Mode      : ${CYAN}${r.mode}${RESET}\n`);
      break;
    }
    case "file": {
      banner();
      const filePath = args[1];
      if (!filePath) { console.error("Provide a file path."); process.exit(1); }
      const text = fs.readFileSync(path.resolve(filePath), "utf8");
      const r = compress(text, modeArg);
      printStats(r);
      const outPath = filePath.replace(/(\.[^.]+)$/, ".sutra$1");
      fs.writeFileSync(outPath, r.text, "utf8");
      console.error(`  ${GREEN}Saved compressed file: ${outPath}${RESET}`);
      break;
    }
    default: {
      banner();
      console.log(`${BOLD}Usage:${RESET}
  node tokenasutra-claude.js compress "text" [--mode=code|prompt|doc|auto]
  node tokenasutra-claude.js expand   "compressed text"
  node tokenasutra-claude.js pipe     [--mode=auto]  < input.txt
  node tokenasutra-claude.js stats    "text"
  node tokenasutra-claude.js file     path/to/file.txt [--mode=code]

${BOLD}Modes:${RESET}
  code   — JS/Python/TS source code compression
  prompt — Natural language prompt compression
  doc    — Document/academic text compression
  auto   — Auto-detect best mode (default)

${BOLD}CLAUDE.md Integration:${RESET}
  Add to your project CLAUDE.md:
  "Compress large context: node tokenasutra-claude.js pipe --mode=auto"
`);
    }
  }
}

main().catch(e => { console.error(e); process.exit(1); });
