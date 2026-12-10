import type { GlossaryEntry } from "../components/terms";

/** Architect path · Domain 2 (days 6–8): tool design, tool errors, tool distribution, MCP in Claude Code. */
export const GLOSSARY: GlossaryEntry[] = [
  {
    term: "Misrouting",
    aliases: ["misrouted", "misroutes"],
    def: "A request goes to the wrong tool, because two tool descriptions are ambiguous or overlap and the model has to guess.",
    example: "`analyze_content` and `analyze_document` with near-identical descriptions: web pages end up in the document tool.",
  },
  {
    term: "Input/output contract",
    aliases: ["input/output contracts"],
    def: "What a tool promises: which inputs it accepts and what shape of result it returns. A purpose-specific tool can state both; a do-everything tool cannot.",
    example: "`verify_claim_against_source`: takes a claim and a source, returns supported, contradicted or not found.",
  },
  {
    term: "Keyword-sensitive instruction",
    aliases: ["keyword-sensitive instructions"],
    def: "A system-prompt line that ties a word to an action. The model can then link that word to one tool and choose it whenever the word appears, whatever the tool descriptions say.",
    example: "\"Whenever the customer mentions their account, retrieve the account first\" pulls an order question that contains \"account\" to `get_customer`.",
  },
  {
    term: "isError",
    def: "The flag an MCP tool sets on its result to say the call failed. The failure comes back as a tool result the agent can read and react to.",
    example: "`{ \"content\": [{ \"type\": \"text\", \"text\": \"Order service timed out\" }], \"isError\": true }`",
    versus: "The Messages API's `tool_result` block spells the same idea `is_error`.",
  },
  {
    term: "errorCategory",
    def: "A field in a structured tool error that names the kind of failure. The guide lists transient, validation and permission, and treats business rule violations as a fourth kind.",
    example: "`errorCategory: \"transient\"` for a timeout; `\"validation\"` for a malformed order ID.",
  },
  {
    term: "isRetryable",
    aliases: ["retriable: false"],
    def: "A boolean in a structured tool error that says whether making the same call again can succeed. It prevents retries that can never work.",
    example: "A timeout: `isRetryable: true`. A refund above the policy limit: `isRetryable: false`.",
  },
  {
    term: "Validation error",
    aliases: ["validation errors"],
    def: "A tool failure caused by invalid input. The same call fails again every time; a corrected call can succeed.",
    example: "`lookup_order` receives a customer name where an order ID is required.",
    versus: "A transient error, where the same call can succeed a moment later.",
  },
  {
    term: "Business error",
    aliases: ["business errors"],
    def: "A tool failure caused by a business rule: the request is valid, but policy does not allow it. It is not retryable, and the agent should explain it.",
    example: "A $900 refund when policy allows automatic refunds up to $500.",
  },
  {
    term: "Permission error",
    aliases: ["permission errors"],
    def: "A tool failure because the caller is not allowed to perform the action or see the data. Retrying does not help; the agent escalates or takes another route.",
    example: "The support agent's credentials may not read another region's customer records.",
  },
  {
    term: "Partial results",
    def: "What a subagent did obtain before a failure stopped it. Passed up with the error so the coordinator can continue with less instead of starting over.",
    example: "\"3 of 5 sources fetched; the journal index timed out twice; here are the 3.\"",
  },
  {
    term: "Scoped tool access",
    def: "Giving each agent only the tools its role needs, plus at most a few narrow cross-role tools for frequent needs.",
    example: "The synthesis agent gets its writing tools and a narrow `verify_fact`, but no general web search.",
  },
  {
    term: "Project scope",
    def: "For MCP servers in Claude Code: defined in `.mcp.json` at the project root and committed, so everyone who clones the repository gets the server.",
    example: "The team's issue-tracker server, with its token referenced as `${TRACKER_TOKEN}`.",
    versus: "User scope: only you, in all your projects.",
  },
  {
    term: "User scope",
    def: "For MCP servers in Claude Code: stored in `~/.claude.json` in your home directory. Available to you in all your projects and not shared with the team.",
    example: "An experimental server you are trying out before proposing it to the team.",
    versus: "Project scope: `.mcp.json`, committed and shared.",
  },
  {
    term: "~/.claude.json",
    def: "A Claude Code file in your home directory. Among other things it holds your user-scoped MCP servers. It is personal and is not committed anywhere.",
    example: "`claude mcp add --scope user …` writes the server here.",
  },
  {
    term: "Environment variable expansion",
    aliases: ["${var:-default}", "${token}"],
    def: "In `.mcp.json`, a reference such as `${GITHUB_TOKEN}` is replaced with the value of that environment variable when Claude Code starts the server. `${VAR:-default}` adds a fallback.",
    example: "`\"Authorization\": \"Bearer ${GITHUB_TOKEN}\"`: the file can be committed, because the token is only on each developer's machine.",
  },
  {
    term: "Community MCP server",
    aliases: ["community mcp servers"],
    def: "An existing, publicly available MCP server for a common product. The guide's default for standard integrations; a custom server is for team-specific workflows.",
    example: "Use an existing Jira server; write your own only for your team's internal release process.",
  },
  {
    term: "Content catalog",
    aliases: ["content catalogs"],
    def: "A listing of what data is available, such as issue summaries, a documentation hierarchy or a database schema. Exposed as an MCP resource, it lets the agent see what exists without calling tools to find out.",
    example: "A schema resource listing every table and column, read before the agent writes its first query.",
  },
  {
    term: "Exploratory tool calls",
    aliases: ["exploratory tool call"],
    def: "Tool calls an agent makes only to find out what exists, before it can make the call that answers the question.",
    example: "List tables, describe three of them, try a query: four calls before the useful one.",
  },
  {
    term: "Anchor text",
    def: "The piece of existing text that an Edit call asks to replace. It has to match exactly once in the file, or Edit fails.",
    example: "`retries: 3,` appears in four blocks, so it is not a usable anchor on its own.",
  },
];
