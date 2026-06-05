// Root entry for npm package — re-export core APIs
module.exports = {
  // Shared engine (low-level sutras)
  engine: require('./shared/engine'),
  // Codex middleware & CLI helpers
  codex: require('./codex-plugin/tokenasutra-codex'),
  // Claude CLI wrapper
  claude: require('./claude-code-plugin/tokenasutra-claude')
};
