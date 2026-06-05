/**
 * टोकनसूत्र — TokenSutra Compression Engine
 * Inspired by Pāṇini's Aṣṭādhyāyī: maximum meaning, minimum symbols.
 * 
 * Works with: Claude Code, OpenAI Codex, any LLM API
 */

"use strict";

// ─── SUTRA DEFINITIONS ────────────────────────────────────────────────────────
// Each sutra: { id, sym, description, from (RegExp), to (string), category }
// Bidirectional: compress() and expand() both use this table.

const SUTRAS = {
  code: [
    { id: "fn",      sym: "fn",    desc: "function → fn",            from: /\bfunction\b/g,        to: "fn" },
    { id: "ret",     sym: "ret",   desc: "return → ret",             from: /\breturn\b/g,           to: "ret" },
    { id: "con",     sym: "c",     desc: "const → c",               from: /\bconst\b/g,            to: "c" },
    { id: "lt",      sym: "l",     desc: "let → l",                  from: /\blet\b/g,              to: "l" },
    { id: "cb",      sym: "cb",    desc: "callback → cb",            from: /\bcallback\b/g,         to: "cb" },
    { id: "req",     sym: "req",   desc: "require → req",            from: /\brequire\b/g,          to: "req" },
    { id: "res",     sym: "res",   desc: "response → res",           from: /\bresponse\b/g,         to: "res" },
    { id: "err",     sym: "err",   desc: "error → err",              from: /\berror\b/g,            to: "err" },
    { id: "str",     sym: "str",   desc: "string → str",             from: /\bstring\b/g,           to: "str" },
    { id: "arr",     sym: "arr",   desc: "array → arr",              from: /\barray\b/g,            to: "arr" },
    { id: "obj",     sym: "obj",   desc: "object → obj",             from: /\bobject\b/g,           to: "obj" },
    { id: "int",     sym: "int",   desc: "integer → int",            from: /\binteger\b/g,          to: "int" },
    { id: "bool",    sym: "bool",  desc: "boolean → bool",           from: /\bboolean\b/g,          to: "bool" },
    { id: "msg",     sym: "msg",   desc: "message → msg",            from: /\bmessage\b/g,          to: "msg" },
    { id: "tmpl",    sym: "tmpl",  desc: "template → tmpl",          from: /\btemplate\b/g,         to: "tmpl" },
    { id: "cfg",     sym: "cfg",   desc: "configuration → cfg",      from: /\bconfiguration\b/g,    to: "cfg" },
    { id: "utils",   sym: "utils", desc: "utilities → utils",        from: /\butilities\b/g,        to: "utils" },
    { id: "doc",     sym: "doc",   desc: "document → doc",           from: /\bdocument\b/g,         to: "doc" },
    { id: "param",   sym: "prm",   desc: "parameter → prm",          from: /\bparameter\b/g,        to: "prm" },
    { id: "async",   sym: "a-fn",  desc: "async function → a-fn",    from: /async\s+function/g,     to: "a-fn" },
    { id: "import",  sym: "imp",   desc: "import → imp",             from: /\bimport\b/g,           to: "imp" },
    { id: "export",  sym: "exp",   desc: "export → exp",             from: /\bexport\b/g,           to: "exp" },
    { id: "default", sym: "def",   desc: "default → def",            from: /\bdefault\b/g,          to: "def" },
    { id: "ws",      sym: "·",     desc: "collapse whitespace",       from: /[ \t]{2,}/g,            to: " " },
    { id: "nl",      sym: "↵↵",   desc: "strip extra blank lines",   from: /\n{3,}/g,               to: "\n\n" },
  ],

  prompt: [
    { id: "impl",    sym: "impl",  desc: "implementation → impl",    from: /\bimplementation\b/gi,  to: "impl" },
    { id: "ex",      sym: "ex",    desc: "example → ex",             from: /\bexample\b/gi,         to: "ex" },
    { id: "reqs",    sym: "reqs",  desc: "requirements → reqs",      from: /\brequirements\b/gi,    to: "reqs" },
    { id: "spec",    sym: "spec",  desc: "specification → spec",     from: /\bspecification\b/gi,   to: "spec" },
    { id: "ctx",     sym: "ctx",   desc: "context → ctx",            from: /\bcontext\b/gi,         to: "ctx" },
    { id: "lang",    sym: "lang",  desc: "language → lang",          from: /\blanguage\b/gi,        to: "lang" },
    { id: "feats",   sym: "feats", desc: "features → feats",         from: /\bfeatures\b/gi,        to: "feats" },
    { id: "func",    sym: "func",  desc: "functionality → func",     from: /\bfunctionality\b/gi,   to: "func" },
    { id: "sys",     sym: "sys",   desc: "system → sys",             from: /\bsystem\b/gi,          to: "sys" },
    { id: "app",     sym: "app",   desc: "application → app",        from: /\bapplication\b/gi,     to: "app" },
    { id: "info",    sym: "info",  desc: "information → info",       from: /\binformation\b/gi,     to: "info" },
    { id: "desc",    sym: "desc",  desc: "description → desc",       from: /\bdescription\b/gi,     to: "desc" },
    { id: "with",    sym: "w/",    desc: "with → w/",                from: /\bwith\b/gi,            to: "w/" },
    { id: "without", sym: "w/o",   desc: "without → w/o",            from: /\bwithout\b/gi,         to: "w/o" },
    { id: "and",     sym: "&",     desc: "and → &",                  from: / and /gi,               to: " & " },
    { id: "please",  sym: "plz",   desc: "please → plz",             from: /\bplease\b/gi,          to: "plz" },
    { id: "config",  sym: "cfg",   desc: "configuration → cfg",      from: /\bconfiguration\b/gi,   to: "cfg" },
    { id: "ws",      sym: "·",     desc: "collapse whitespace",       from: /[ \t]{2,}/g,            to: " " },
    { id: "nl",      sym: "↵↵",   desc: "strip extra blank lines",   from: /\n{3,}/g,               to: "\n\n" },
  ],

  doc: [
    { id: "cf",      sym: "cf.",    desc: "see also → cf.",           from: /\bsee also\b/gi,        to: "cf." },
    { id: "eg",      sym: "eg.",    desc: "for example → eg.",        from: /\bfor example\b/gi,     to: "eg." },
    { id: "ie",      sym: "ie.",    desc: "that is → ie.",            from: /\bthat is\b/gi,         to: "ie." },
    { id: "etal",    sym: "et al.", desc: "and others → et al.",      from: /\band others\b/gi,      to: "et al." },
    { id: "approx",  sym: "approx.",desc: "approximately → approx.",  from: /\bapproximately\b/gi,   to: "approx." },
    { id: "max",     sym: "max",    desc: "maximum → max",            from: /\bmaximum\b/gi,         to: "max" },
    { id: "min",     sym: "min",    desc: "minimum → min",            from: /\bminimum\b/gi,         to: "min" },
    { id: "avg",     sym: "avg",    desc: "average → avg",            from: /\baverage\b/gi,         to: "avg" },
    { id: "num",     sym: "num",    desc: "number → num",             from: /\bnumber\b/gi,          to: "num" },
    { id: "fig",     sym: "Fig.",   desc: "Figure → Fig.",            from: /\bFigure\b/g,           to: "Fig." },
    { id: "sec",     sym: "sec.",   desc: "section → sec.",           from: /\bsection\b/gi,         to: "sec." },
    { id: "para",    sym: "para.",  desc: "paragraph → para.",        from: /\bparagraph\b/gi,       to: "para." },
    { id: "defn",    sym: "def.",   desc: "definition → def.",        from: /\bdefinition\b/gi,      to: "def." },
    { id: "ref",     sym: "ref.",   desc: "reference → ref.",         from: /\breference\b/gi,       to: "ref." },
    { id: "intro",   sym: "intro.", desc: "introduction → intro.",    from: /\bintroduction\b/gi,    to: "intro." },
    { id: "ws",      sym: "·",      desc: "collapse whitespace",      from: /[ \t]{2,}/g,            to: " " },
    { id: "nl",      sym: "↵↵",    desc: "strip extra blank lines",  from: /\n{3,}/g,               to: "\n\n" },
  ]
  
  // Sanskrit-inspired mode: uses short transliterated Sanskrit roots
  // These are meant to be compact, reversible tokens inspired by
  // Sanskrit vocabulary (kriyā, phala, prayoga, sandarbha, vastu, etc.).
  // The tokens are transliterated and intentionally short to save tokens.
  ,sanskrit: [
    { id: "kri",   sym: "kri",   desc: "function → kri (kriyā)",         from: /\bfunction\b/g,        to: "kri" },
    { id: "phl",   sym: "phl",   desc: "return → phl (phala)",          from: /\breturn\b/g,          to: "phl" },
    { id: "pray",  sym: "pray",  desc: "implementation → pray (prayoga)", from: /\bimplementation\b/gi, to: "pray" },
    { id: "sand",  sym: "sand",  desc: "context → sand (sandarbha)",      from: /\bcontext\b/gi,        to: "sand" },
    { id: "kram",  sym: "kram",  desc: "array → kram (kramā)",          from: /\barray\b/gi,          to: "kram" },
    { id: "vast",  sym: "vast",  desc: "object → vast (vastu)",         from: /\bobject\b/gi,         to: "vast" },
    { id: "par",   sym: "par",   desc: "parameter → par (parāmetra)",   from: /\bparameter\b/gi,     to: "par" },
    { id: "sat",   sym: "sat",   desc: "true → sat (satyam)",           from: /\btrue\b/g,            to: "sat" },
    { id: "asat",  sym: "asat",  desc: "false → asat (asatyam)",        from: /\bfalse\b/g,           to: "asat" },
    { id: "impl",  sym: "impl",  desc: "impl → pray (map existing impl)", from: /\bimpl\b/gi,         to: "pray" },
    { id: "ws",    sym: "·",     desc: "collapse whitespace",            from: /[ \t]{2,}/g,            to: " " },
    { id: "nl",    sym: "↵↵",    desc: "strip extra blank lines",        from: /\n{3,}/g,               to: "\n\n" }
  ]
};

// Expansion map: compressed → full English (for decompression/explain)
const EXPAND_MAP = {
  // Code
  "fn": "function", "ret": "return", " c ": " const ", " l ": " let ",
  "cb": "callback", "req": "require", "res": "response", "err": "error",
  "str": "string", "arr": "array", "obj": "object", "int": "integer",
  "bool": "boolean", "msg": "message", "tmpl": "template", "cfg": "configuration",
  "utils": "utilities", "doc": "document", "prm": "parameter",
  "a-fn": "async function", "imp": "import", "exp": "export", "def": "default",
  // Prompt
  "impl": "implementation", "ex": "example", "reqs": "requirements",
  "spec": "specification", "ctx": "context", "lang": "language",
  "feats": "features", "func": "functionality", "sys": "system",
  "app": "application", "info": "information", "desc": "description",
  "w/": "with", "w/o": "without", " & ": " and ", "plz": "please",
  // Doc
  "cf.": "see also", "eg.": "for example", "ie.": "that is",
  "et al.": "and others", "approx.": "approximately", "max": "maximum",
  "min": "minimum", "avg": "average", "num": "number", "Fig.": "Figure",
  "sec.": "section", "para.": "paragraph", "def.": "definition",
  "ref.": "reference", "intro.": "introduction"
  // Sanskrit tokens (transliterated) → full English
  ,"kri": "function", "phl": "return", "pray": "implementation",
  "sand": "context", "kram": "array", "vast": "object",
  "par": "parameter", "sat": "true", "asat": "false"
};

// ─── CORE FUNCTIONS ───────────────────────────────────────────────────────────

/**
 * Compress text using Sanskrit sutric rules
 * @param {string} text - Input text
 * @param {string} mode - 'code' | 'prompt' | 'doc'
 * @returns {{ compressed: string, originalTokens: number, compressedTokens: number, savings: number, ratio: number }}
 */
function compress(text, mode = "prompt") {
  const sutras = SUTRAS[mode] || SUTRAS.prompt;
  let result = text;
  for (const sutra of sutras) {
    result = result.replace(sutra.from, sutra.to);
  }
  const orig = estimateTokens(text);
  const comp = estimateTokens(result);
  return {
    compressed: result,
    originalTokens: orig,
    compressedTokens: comp,
    savings: Math.max(0, orig - comp),
    ratio: orig > 0 ? +(comp / orig).toFixed(3) : 1,
    pct: orig > 0 ? Math.round(((orig - comp) / orig) * 100) : 0
  };
}

/**
 * Expand compressed text back to full English
 * @param {string} text - Compressed text
 * @returns {string} - Expanded full English text
 */
function expand(text) {
  let result = text;
  // Sort by length descending to avoid partial replacements
  const entries = Object.entries(EXPAND_MAP).sort((a, b) => b[0].length - a[0].length);
  for (const [short, full] of entries) {
    const escaped = short.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    result = result.replace(new RegExp(escaped, "g"), full);
  }
  return result;
}

/**
 * Estimate token count (GPT/Claude approximation)
 * @param {string} text
 * @returns {number}
 */
function estimateTokens(text) {
  if (!text) return 0;
  // ~4 chars per token for English, adjusted for code
  return Math.ceil(text.length / 4);
}

/**
 * Auto-detect best mode for given text
 * @param {string} text
 * @returns {'code'|'prompt'|'doc'}
 */
function autoDetectMode(text) {
  const codeSignals = /\b(function|const|let|var|return|import|export|class|async|await|=>)\b/;
  const docSignals = /\b(Figure|section|paragraph|reference|approximately|definition)\b/i;
  if (codeSignals.test(text)) return "code";
  if (docSignals.test(text)) return "doc";
  return "prompt";
}

module.exports = { compress, expand, estimateTokens, autoDetectMode, SUTRAS, EXPAND_MAP };
