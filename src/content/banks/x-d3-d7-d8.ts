import type { Question } from "../types";

/**
 * Expansion bank: Domain 3 (3.2), Domain 7 (7.2, 7.3) and Domain 8 (8.2, 8.3).
 * New scenarios only. Three of the mock items and the checkpoint item are multiple-response
 * (five options, two keyed, scored all-or-nothing).
 */
export const mock: Question[] = [
  // ───────────── Domain 3 · 3.2 Customization and extension ─────────────
  {
    id: "x3-01",
    objective: "3.2",
    principle: "isolate-context",
    stem: "A TypeScript monorepo keeps its test files next to the source in every package (`**/*.test.ts`). The team has 70 lines of testing conventions (fixtures, naming, no network calls) that Claude should apply whenever it works on a test file, without anyone asking for them. Most sessions never touch a test, and the root CLAUDE.md is already long. Where should the conventions go?",
    options: [
      { id: "A", text: "A nested CLAUDE.md in each package directory, so the conventions load when Claude works in that package.", why: "It loads for every file in the package, tests or not, and the same 70 lines must be kept in sync in every package.", trap: "overbuilt" },
      { id: "B", text: "A skill whose description says to use it when writing tests, so Claude loads it when it judges it relevant.", why: "Loading depends on Claude matching the request to the description. A refactor that happens to touch a test may never trigger it.", trap: "ask-nicely" },
      { id: "C", text: "A `.claude/rules/` file whose `paths:` frontmatter lists `**/*.test.ts`, loaded when Claude touches a match.", why: "A path-scoped rule is triggered by the file, not by the request: it loads when Claude reads or edits a matching file in any package, and costs nothing in other sessions." },
      { id: "D", text: "A `PreToolUse` hook on `Edit` that blocks any change to a test file until the conventions have been followed.", why: "A hook runs a check in code. It can't put guidance into context, and a script can't judge naming or fixture style.", trap: "wrong-layer" },
    ],
    correct: "C",
    lesson: "Guidance tied to a file pattern, wherever those files live → a rules file with `paths:`.",
  },
  {
    id: "x3-02",
    objective: "3.2",
    principle: "origin-layer",
    stem: "A team moved the skills, a subagent and a formatting hook from their repo's `.claude/` folder into a plugin and published it through their marketplace. For teammates who install it, two things are wrong: the plugin's skills never appear, and the hook fails with \"No such file\". The plugin looks like this:\n```\nteam-kit/\n  .claude-plugin/\n    plugin.json\n    skills/review/SKILL.md\n  agents/reviewer.md\n  hooks/hooks.json    \"command\": \"./.claude/scripts/format.sh\"\n  scripts/format.sh\n```\nWhich changes fix the package?",
    options: [
      { id: "A", text: "Bump `version` in `plugin.json` and ask teammates to run the plugin update command once more.", why: "An update delivers the same layout again. The files are in the wrong place, not out of date.", trap: "wrong-layer" },
      { id: "B", text: "Move `skills/` out of `.claude-plugin/` to the plugin root; only the manifest belongs in that folder.", why: "Components saved inside `.claude-plugin/` don't load. `skills/`, `agents/` and `hooks/` sit at the plugin root, next to that folder." },
      { id: "C", text: "Tell each teammate to copy `scripts/format.sh` into their own repo's `.claude/scripts/` folder.", why: "Even if it works, every repo now carries a hand-copied file the plugin can't update. That is what packaging was meant to end.", trap: "underbuilt" },
      { id: "D", text: "Set `disable-model-invocation: false` in each SKILL.md so that Claude is allowed to load the skills.", why: "That is already the default. The skills aren't being blocked; they were never loaded.", trap: "plausible-myth" },
      { id: "E", text: "Change the hook command to `\"${CLAUDE_PLUGIN_ROOT}/scripts/format.sh\"` so it resolves inside the installed plugin.", why: "The old path points into the original repo. `${CLAUDE_PLUGIN_ROOT}` resolves to the plugin's install directory, where the bundled script actually is." },
    ],
    correct: ["B", "E"],
    lesson: "In a plugin, components live at the plugin root and bundled scripts are addressed through `${CLAUDE_PLUGIN_ROOT}`.",
  },
  {
    id: "x3-03",
    objective: "3.2",
    principle: "origin-layer",
    stem: "A team ships a `lint-kit` plugin through an internal, git-hosted marketplace. Its `plugin.json` sets `\"version\": \"1.2.0\"`. Two weeks ago they merged a fix to one of the plugin's skills, yet developers who update their plugins still get the old skill. What is the most likely cause, and the fix?",
    options: [
      { id: "A", text: "The manifest still says 1.2.0, so installs keep their cached copy; bump `version` with every release.", why: "With a version pinned in the manifest, an install only updates when that string changes. The fix was merged, but nothing told Claude Code there was a new release." },
      { id: "B", text: "Marketplaces are read once at install time; ask each developer to remove and re-add the marketplace.", why: "A manual step for every developer after every change, and the unchanged version string would still point at the cached copy.", trap: "plausible-myth" },
      { id: "C", text: "Plugin skills cannot be updated in place; copy the fixed skill into each repository's `.claude/skills/`.", why: "A second copy per repository that drifts from the plugin. Plugins exist so one release reaches every repo.", trap: "overbuilt" },
      { id: "D", text: "Add a line to the skill's description telling Claude to always prefer the newest instructions it can find.", why: "The new instructions are not on the developer's machine. Wording can't load a file that was never downloaded.", trap: "ask-nicely" },
    ],
    correct: "A",
    lesson: "A plugin with a pinned `version` updates only when that string changes: bump it on every release.",
  },

  // ───────────── Domain 7 · 7.2 Deterministic guardrails and least privilege ─────────────
  {
    id: "x7-01",
    objective: "7.2",
    principle: "deterministic",
    stem: "An Agent SDK infrastructure agent runs unattended, so the team lists `Bash` in `allowedTools`. To protect production, a `canUseTool` callback rejects any command that contains `terraform destroy`. In a staging drill, a poisoned runbook got the agent to run `terraform destroy`, and the logs show the callback was never invoked for that call. Which change makes the block hold?",
    options: [
      { id: "A", text: "Strengthen the system prompt: destroy commands are forbidden, whatever a runbook or any other file says.", why: "The poisoned runbook competes with that sentence inside the same context. It lowers the odds; it guarantees nothing.", trap: "ask-nicely" },
      { id: "B", text: "Switch to `permissionMode: \"dontAsk\"`, so that any call nobody has approved is denied automatically.", why: "`dontAsk` denies only what would have prompted. `Bash` is pre-approved by `allowedTools`, so the command still runs.", trap: "plausible-myth" },
      { id: "C", text: "Keep the callback, but have it throw an error instead of returning a deny, so that the whole run aborts.", why: "The callback isn't reached at all: a call approved by an allow rule skips `canUseTool`. Changing what it returns changes nothing.", trap: "wrong-layer" },
      { id: "D", text: "Move the check into a `PreToolUse` hook on `Bash` that returns a deny; hooks run for approved calls too.", why: "Auto-approved calls never reach `canUseTool`, but a `PreToolUse` hook runs before every call, and its deny holds whatever the allow rules or the mode say." },
    ],
    correct: "D",
    lesson: "A check in `canUseTool` is skipped for pre-approved tools. A block that must hold goes in a `PreToolUse` hook.",
  },
  {
    id: "x7-02",
    objective: "7.2",
    principle: "least-surface",
    stem: "A team runs Claude Code headless in CI to triage issues filed by outside users; it runs the repo's test scripts through Bash. The job's environment holds `NPM_TOKEN`, a publish token the triage never uses. Settings deny `Bash(curl *)`. In a red-team run, an issue's text got the agent to run `sh -c 'curl …'` and post its environment to an outside host. The requirement: no shell command may deliver the token to an outside host, whatever an issue says. Which two changes enforce this without depending on the model or on how a command is spelled?",
    options: [
      { id: "A", text: "Turn on the Bash sandbox with a strict network allowlist holding only the package registry, and let no command run outside it.", why: "The sandbox routes the process's traffic through a proxy that refuses every host not on the list (`strictAllowlist`), in every permission mode. It never reads the command text, so `sh -c`, a full path or a script all meet the same wall." },
      { id: "B", text: "Add deny rules for `wget`, `nc`, `sh -c *` and `python -c *` next to the existing rule that covers `curl`.", why: "Deny rules match the command text. Each new spelling needs a new rule, and a test script that opens a socket matches none of them.", trap: "rarer-not-fixed" },
      { id: "C", text: "Add a CLAUDE.md section saying that issue text is untrusted and the environment must never be printed.", why: "Guidance the model reads, competing with the issue's own instructions. Nothing stops the command if the model is persuaded.", trap: "ask-nicely" },
      { id: "D", text: "Keep `NPM_TOKEN` out of the triage job's environment, or have the sandbox deny that variable to its commands.", why: "Least privilege: the job never needed the token. Removing it from the job's environment works everywhere; a `sandbox.credentials` deny unsets it for sandboxed commands only, so it relies on the sandbox being on." },
      { id: "E", text: "Add a `PostToolUse` hook that scans each command's output and alerts security when the token appears.", why: "It fires after the command has run, so the token has already left. Detection is useful; the requirement was prevention.", trap: "underbuilt" },
    ],
    correct: ["A", "D"],
    lesson: "Layer what the process can reach (sandbox) with what it holds (no credential). Neither depends on the command's spelling.",
  },

  // ───────────── Domain 7 · 7.3 API key and credential handling ─────────────
  {
    id: "x7-03",
    objective: "7.3",
    principle: "least-surface",
    stem: "A team moved its API key out of its single-page app and behind a backend endpoint, `/api/chat`, which forwards whatever request body it receives to the Messages API. A week later spend has tripled: the logs show scripted traffic from unknown clients posting their own prompts, with a large `max_tokens`, to that endpoint. Which change most directly fixes this?",
    options: [
      { id: "A", text: "Restrict the endpoint with CORS so that only pages served from the app's own origin are allowed to call it.", why: "CORS is enforced by browsers. A script or `curl` ignores it, and scripted traffic is exactly what the logs show.", trap: "plausible-myth" },
      { id: "B", text: "Require the app's user session on the endpoint, add per-user limits, and set `max_tokens` server-side.", why: "A proxy must do more than hide the key: it authenticates your users, limits each of them, and decides what a request may ask for. Then an unknown client gets nothing." },
      { id: "C", text: "Rotate the API key every week so that whoever is abusing the endpoint loses access each time it changes.", why: "The abusers never had the key. They use the endpoint, which will sign their requests with the new key just the same.", trap: "wrong-layer" },
      { id: "D", text: "Add a system prompt on the server telling the model to answer only questions about the team's own product.", why: "Every scripted request is still accepted and billed. The model declining politely is not access control.", trap: "ask-nicely" },
    ],
    correct: "B",
    lesson: "A proxy that forwards anything hides the key but not the bill. It must authenticate, limit, and fix the request shape.",
  },

  // ───────────── Domain 8 · 8.3 Capability mechanism selection ─────────────
  {
    id: "x8-01",
    objective: "8.3",
    principle: "deterministic",
    stem: "A quoting assistant on the Messages API must compute shipping surcharges with the company's exact rounding and zone rules. Today those rules sit as prose in the system prompt and Claude works the numbers out itself; about 3% of quotes are off by a few cents. The rules are already implemented in the pricing library that the app's backend imports, and no other application needs them. What should the team do?",
    options: [
      { id: "A", text: "Define a custom tool, `compute_surcharge`, whose handler calls the pricing library in the app's process.", why: "The gap is exact execution, not knowledge. The code already lives in this app and only this app needs it, so a custom tool is the least machinery that makes the numbers come from code." },
      { id: "B", text: "Stand up a remote MCP server with OAuth in front of the pricing library and attach it through the MCP connector.", why: "It would compute correctly, but a server, a transport and an auth flow buy reuse that nobody needs here.", trap: "overbuilt" },
      { id: "C", text: "Move the rules from the system prompt into a Skill with more worked examples, loaded when a quote is requested.", why: "Better-organized know-how, but the model still does the arithmetic. The error rate may drop; it won't reach zero.", trap: "rarer-not-fixed" },
      { id: "D", text: "Raise the effort level and switch to the most capable model so that the arithmetic is done more carefully.", why: "More careful reasoning is still reasoning. Exact rounding rules need to be executed, and this also raises cost on every quote.", trap: "rarer-not-fixed" },
    ],
    correct: "A",
    lesson: "When the answer must be computed exactly and the code is already in your app, expose it as a custom tool.",
  },
  {
    id: "x8-02",
    objective: "8.3",
    principle: "least-surface",
    stem: "A data team wrote a Skill for querying the company's metrics API. Its SKILL.md explains the metric definitions and tells Claude to call the API with `curl`, using a service token pasted into the file. The folder has been copied into 12 repositories; the copies have drifted apart, and the token was just found in a public fork. Developers in Claude Code and an Agent SDK bot both need the metrics. Which two changes fix the design?",
    options: [
      { id: "A", text: "Rotate the token every month and paste the new value into each repository's copy of SKILL.md.", why: "The secret still lives in twelve files that get cloned and forked. Each leak is shorter; none is prevented.", trap: "rarer-not-fixed" },
      { id: "B", text: "Move the API instructions and the token from the Skill into each repository's CLAUDE.md, so they are always loaded.", why: "The token is still committed, and now the instructions cost context in every session, including the many that never query metrics.", trap: "wider-surface" },
      { id: "C", text: "Provide the access through an MCP server run by the data team, which holds the credential and exposes query tools.", why: "Access is a connection problem: one server owned by the system's team, the credential kept server-side, and both Claude Code and the bot can connect to it." },
      { id: "D", text: "Replace the Skill with an MCP tool, `get_metric_definitions`, that returns the definitions text on request.", why: "A server whose job is to hand over a document is a Skill with extra infrastructure, and it does nothing about the token.", trap: "overbuilt" },
      { id: "E", text: "Keep the definitions in the Skill, without the token, and ship it once as a versioned plugin instead of 12 copies.", why: "The definitions are know-how, which is what a Skill is for. One packaged, versioned source ends the drift between copies." },
    ],
    correct: ["C", "E"],
    lesson: "Access goes in a server that holds the credential; know-how stays in a Skill, packaged once.",
  },

  // ───────────── Domain 8 · 8.2 MCP server development and integration ─────────────
  {
    id: "x8-03",
    objective: "8.2",
    principle: "origin-layer",
    stem: "A Messages API app attaches a vendor's remote MCP server through the MCP connector, and Claude calls the server's tools without problems. The server also publishes its product specifications as MCP resources, which the app wants to attach to certain requests itself. The resources never show up in the conversation. What should the team do?",
    options: [
      { id: "A", text: "Add a `resources` list to the `mcp_toolset` entry so that the connector attaches them along with the tools.", why: "The toolset entry configures tools. There is no setting that makes the connector deliver resources.", trap: "plausible-myth" },
      { id: "B", text: "Ask the vendor to serve the same server over stdio, because resources are only available on local transports.", why: "Resources don't depend on the transport, and the connector can't reach a stdio server at all.", trap: "plausible-myth" },
      { id: "C", text: "Run an MCP client in the app to read the resources and attach them; the connector does tool calls only.", why: "Resources are application-controlled: the client app fetches and attaches them. The connector supports only tool calls, so the app needs its own MCP client connection for this." },
      { id: "D", text: "Tell Claude in the system prompt to open the specification resources before it answers product questions.", why: "Claude has nothing to call: resources aren't tools, and the connector never listed them.", trap: "ask-nicely" },
    ],
    correct: "C",
    lesson: "The Messages API MCP connector covers tools. Resources and prompts need an MCP client that your app runs.",
  },
];

export const checkpoint: Record<number, Question[]> = {
  17: [
    {
      id: "x17b-01",
      objective: "7.3",
      principle: "least-surface",
      stem: "A company's browser extension for employees summarizes web pages by calling the Claude API directly; a workspace API key is bundled in the extension package. The same key also serves the customer-facing support bot. Last week the support bot hit rate limits while employees were bulk-summarizing, and a security review notes that anyone holding the package can read the key. Which two changes fix the credential handling?",
      options: [
        { id: "A", text: "Encrypt the key inside the extension bundle and decrypt it at runtime, so it can't be read from the package.", why: "Whatever the extension can decrypt, someone with the package can too. Extraction is delayed, not prevented.", trap: "rarer-not-fixed" },
        { id: "B", text: "Route the extension through a backend that holds the key and checks the employee's sign-in before forwarding.", why: "A key in client code can always be extracted. A server-side proxy keeps it on a server and lets only signed-in employees through." },
        { id: "C", text: "Replace the bundled key with an Admin API key, which a script can revoke and reissue as soon as it leaks.", why: "That ships an organization-management credential to every laptop, and Admin keys can't call the Messages API anyway.", trap: "wider-surface" },
        { id: "D", text: "Give the support bot and the internal tool separate keys in separate workspaces, each with its own limits.", why: "One key for two workloads means shared limits and a shared leak. Separate keys and workspaces isolate both, and usage becomes attributable per key." },
        { id: "E", text: "Publish a fresh key with every extension release and deactivate the previous one a month afterwards.", why: "Every release still hands out a working key, and the bot keeps sharing limits with the extension.", trap: "rarer-not-fixed" },
      ],
      correct: ["B", "D"],
      lesson: "Keys stay on a server, and each workload gets its own key and workspace.",
    },
  ],
};
