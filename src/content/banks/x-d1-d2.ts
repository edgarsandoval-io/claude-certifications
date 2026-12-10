import type { Question } from "../types";

/**
 * Expansion bank · Domains 1 and 2.
 * Adds multiple-response items ("Select TWO": five options, `correct` is an array) and the
 * first-party API vs cloud platform questions (Amazon Bedrock, Vertex AI, Microsoft Foundry).
 */
export const mock: Question[] = [
  // ───────────────────────────── 1.1 Architecture and Runtime Selection ─────────────────────────────
  {
    id: "x1-01",
    objective: "1.1",
    principle: "simplest-architecture",
    stem: "A publisher translates 60-word book blurbs into German. Single-pass translations are accurate but flat, and when an editor lists what is wrong (tone, idiom, length), a second pass reliably fixes it. The editors' checklist is short and explicit. Blurbs arrive in a nightly queue, and nobody watches them being produced. Which design fits best?",
    options: [
      { id: "A", text: "One call drafts, a second scores the draft against the checklist, and feedback loops back for up to three rounds.", why: "An evaluator–optimizer workflow: the criteria are explicit and feedback demonstrably improves the draft. The cap on rounds bounds the cost." },
      { id: "B", text: "An agent with dictionary and web search tools that decides for itself how to research and refine each of the blurbs.", why: "The path is already known: draft, check, revise. An agent adds cost and unpredictability for nothing.", trap: "overbuilt" },
      { id: "C", text: "Five translations of each blurb generated in parallel, with one more call that picks whichever of them reads best.", why: "Five samples of the same flat first pass. Nothing applies the feedback that is known to fix it.", trap: "rarer-not-fixed" },
      { id: "D", text: "The same single call moved to the most capable model tier, with the editors' checklist pasted into the system prompt.", why: "May help a little, but nothing checks the output against the checklist or revises it.", trap: "underbuilt" },
    ],
    correct: "A",
    lesson: "Clear criteria plus feedback that measurably helps → evaluator–optimizer, with a cap on rounds.",
  },
  {
    id: "x1-02",
    objective: "1.1",
    principle: "isolate-context",
    stem: "An orchestrator splits a billing-module rewrite across five subagents, one file each, and runs them in parallel. Each subagent's code is sound on its own, but the pieces don't fit together: three of them invented different signatures for the same shared `Invoice` interface. What is the best correction?",
    options: [
      { id: "A", text: "Give every subagent access to the other subagents' conversations so that they can align with each other as they work.", why: "Subagents run in separate contexts. There is no shared live view to switch on.", trap: "plausible-myth" },
      { id: "B", text: "Have the orchestrator settle the shared interface first, then put it in every brief before parallel work starts.", why: "A subagent sees only its brief. A decision that several pieces depend on must be made once and passed down; only independent work runs in parallel." },
      { id: "C", text: "Add a sixth subagent that reviews the five results after each run and rewrites whichever of them are in conflict.", why: "Repairs the damage on every run while the briefs still lack the shared decision.", trap: "overbuilt" },
      { id: "D", text: "Move the five subagents to a more capable model tier so that each of them infers one consistent interface.", why: "No model can infer what four other isolated contexts decided.", trap: "wrong-layer" },
    ],
    correct: "B",
    lesson: "Parallelize only independent work. Decide what is shared first, and write it into every brief.",
  },

  // ───────────────────────────── 1.2 Agent SDK Construction and Hooks ─────────────────────────────
  {
    id: "x1-03",
    objective: "1.2",
    principle: "deterministic",
    stem: "A hand-written agent loop on the Messages API runs warehouse tools such as `adjust_stock`. Policy requires an audit record for every tool execution. The system prompt tells Claude to call a `write_audit` tool before any other tool, and traces show that it skips that call on roughly one run in ten. Which change meets the requirement?",
    options: [
      { id: "A", text: "Add a PreToolUse hook to the `messages.create` request so that the API itself runs the audit step each time.", why: "Hooks belong to the Agent SDK and Claude Code. The Messages API has no hook field.", trap: "plausible-myth" },
      { id: "B", text: "Move the audit instruction to the top of the system prompt and add two worked examples of the sequence.", why: "Still a request. The model can skip it on any run.", trap: "ask-nicely" },
      { id: "C", text: "Write the audit record in the harness code that executes each `tool_use`; drop the `write_audit` tool.", why: "In a custom loop your code runs every tool, so that code is the place where the record is guaranteed." },
      { id: "D", text: "Set `tool_choice` to force `write_audit` on every request so that the model is unable to skip it.", why: "Forcing one tool on every turn stops the real tools from being called, and it still doesn't tie a record to each execution.", trap: "wrong-layer" },
    ],
    correct: "C",
    lesson: "In your own loop, the deterministic place for a required step is the code that executes the tool.",
  },
  {
    id: "x1-04",
    objective: "1.2",
    principle: "deterministic",
    stem: "An unattended Agent SDK job applies infrastructure changes. Its options:\n```ts\npermissionMode: \"dontAsk\",\nallowedTools: [\"Read\", \"Grep\", \"Bash\"],\nsystemPrompt: \"Never run terraform destroy. Log every shell command to the audit service.\",\n```\nTwo requirements are absolute: `terraform destroy` must never run, and every Bash command must reach the audit service. Which changes make both hold regardless of what the model decides?",
    options: [
      { id: "A", text: "Add a deny rule for the command, such as `disallowedTools: [\"Bash(terraform destroy *)\"]`.", why: "A deny rule blocks matching calls in every permission mode; `allowedTools` only auto-approves and forbids nothing. (The rule matches the command as written; Day 15 adds the layers that cover other spellings.)" },
      { id: "B", text: "Remove `Bash` from `allowedTools` so that each command is sent to `canUseTool` for review and logging.", why: "In `dontAsk`, anything that would prompt is denied and `canUseTool` is never called. The job would lose every Bash command that needs approval.", trap: "plausible-myth" },
      { id: "C", text: "Give the agent a `log_command` tool and instruct it to call that tool before each command.", why: "Whether the log call happens is still the model's decision.", trap: "ask-nicely" },
      { id: "D", text: "Register a `PreToolUse` hook, matcher `\"Bash\"`, that sends each command to the audit service.", why: "The harness calls the hook before every Bash call, whether the command later succeeds or fails. The model can't skip it." },
      { id: "E", text: "Rewrite both rules in the system prompt in capital letters and repeat them at the end of it.", why: "Louder wording is still wording. Neither requirement is enforced.", trap: "ask-nicely" },
    ],
    correct: ["A", "D"],
    lesson: "Must never happen → a deny rule. Must always happen → a hook. Neither belongs in the prompt.",
  },

  // ───────────────────────────── 1.3 Agent Pattern Diagnosis ─────────────────────────────
  {
    id: "x1-05",
    objective: "1.3",
    principle: "cause-not-symptom",
    stem: "A custom Messages API loop compacts its own history: every 20 turns, a summarizer call replaces the older turns with a short summary. In turn 2 the user said \"never edit anything under vendor/\". The trace shows the agent obeying until turn 41, right after a compaction, when it edits `vendor/http.js`. The summary in the trace does not mention the rule. Which change addresses the cause?",
    options: [
      { id: "A", text: "Add a durable memory store so that the rule is saved and then reloaded at the start of the user's next session.", why: "The rule was lost in the middle of one session. Memory fixes forgetting across sessions.", trap: "wrong-layer" },
      { id: "B", text: "Move to a model with a larger context window so that compaction is needed much later in each session.", why: "Later compaction, same loss: the summary still drops the rule when it runs.", trap: "rarer-not-fixed" },
      { id: "C", text: "Lower the loop's turn cap to 40 so that every run ends before a second compaction can drop anything.", why: "Cuts work short, and the first compaction can drop the rule just as well.", trap: "underbuilt" },
      { id: "D", text: "Keep standing rules out of the summarized turns, such as in the system prompt, where no summary rewrites them.", why: "The rule lived only in turns that were summarized away. Text outside the compacted region is sent in full on every request." },
    ],
    correct: "D",
    lesson: "Compaction keeps what the summary keeps. Standing constraints belong where they are never summarized.",
  },
  {
    id: "x1-06",
    objective: "1.3",
    principle: "detect-dont-hide",
    stem: "A daily operations agent runs on a custom loop, one session per ticket. Trace of session 14:\n```\nturn 1     user: \"Rotate the staging certs\"\nturn 2     assistant: \"Which region is staging in?\"   (also asked in sessions 3, 9 and 12)\nturn 5     rotate_cert → \"ok\"\nturn 6–60  verify_cert → \"pending\"   (55 calls, 2 s apart)\nturn 61    harness: MAX_STEPS reached; posts the last assistant text, \"Verifying…\", to the ticket as the result\n```\nWhich changes address defects that this trace shows?",
    options: [
      { id: "A", text: "Raise MAX_STEPS to 500 so that verification has enough turns to finish even on slow days.", why: "More polling before the same ending: an unfinished run posted as a result.", trap: "rarer-not-fixed" },
      { id: "B", text: "Store stable facts such as the staging region outside the session and load them at each start.", why: "The agent asks again in every session, so the fact is missing across sessions. That calls for durable memory." },
      { id: "C", text: "Enable compaction so that the region answer given in earlier sessions is no longer lost.", why: "Compaction manages context inside one session. It carries nothing from one session to the next.", trap: "wrong-layer" },
      { id: "D", text: "Remove the step cap so that the loop ends only when the model returns `end_turn` by itself.", why: "Without a cap, a check that stays pending loops until the money runs out.", trap: "underbuilt" },
      { id: "E", text: "When the cap is hit, mark the run incomplete and escalate, instead of posting the last text.", why: "The cap worked; the reporting didn't. Partial work must never be presented as a finished result." },
    ],
    correct: ["B", "E"],
    lesson: "Forgets across sessions → memory. A cap that fires → report the run as incomplete.",
  },

  // ───────────────────────────── 2.1 Messages API Mechanics ─────────────────────────────
  {
    id: "x2-06",
    objective: "2.1",
    principle: "detect-dont-hide",
    stem: "A market-brief feature uses the `web_search` server tool. The code wraps `client.messages.create` in try/catch and counts every exception as a failed search. The dashboard shows zero failed searches, yet some briefs say that the search could not be completed and cite no sources. All of those responses returned HTTP 200. What explains the gap, and what should the code do?",
    options: [
      { id: "A", text: "Failed searches wait for a `tool_result` with `is_error: true` from the client; send one, then count it.", why: "Server tools run on Anthropic's side. You never send a `tool_result` for them.", trap: "plausible-myth" },
      { id: "B", text: "The SDK retried the failures silently; set `maxRetries` to 0 so that each of them raises an exception.", why: "There is no HTTP error to retry or raise: the responses are successful 200s.", trap: "wrong-error-class" },
      { id: "C", text: "Server tool errors arrive inside the result block with HTTP 200; inspect each `web_search_tool_result`.", why: "A server tool's failure is an error object inside its result block, not an exception. Code has to read the block to see it." },
      { id: "D", text: "Server tool failures surface only as stream events; switch to streaming and listen for the `error` event.", why: "Streaming changes how the same blocks are delivered. The error is still inside the result block.", trap: "plausible-myth" },
    ],
    correct: "C",
    lesson: "A server tool's error comes back inside its result block with HTTP 200. Read the block.",
  },

  // ───────────────────────────── 2.2 Application Boundary and Surface Behavior ─────────────────────────────
  {
    id: "x2-01",
    objective: "2.2",
    principle: "origin-layer",
    stem: "A service calls the Claude API with the TypeScript SDK. The client reads `ANTHROPIC_API_KEY`, and requests send `model: \"claude-sonnet-5-5\"`. The company now requires all model traffic to go through its Amazon Bedrock account. A developer points the client at the Bedrock endpoint and changes nothing else, and every request is rejected. Which changes are needed?",
    options: [
      { id: "A", text: "Authenticate with AWS credentials that IAM permits to call the model, not the Anthropic key.", why: "On a cloud platform, the cloud provider decides who gets in. An Anthropic API key means nothing to Bedrock." },
      { id: "B", text: "Rewrite every request body, because Bedrock does not accept the Messages API's request shape at all.", why: "The Messages request body keeps the same shape. What differs is around it: credentials, model name, features.", trap: "plausible-myth" },
      { id: "C", text: "Send Bedrock's identifier for the model, with its provider prefix: `anthropic.claude-sonnet-5-5`.", why: "Model identifiers are per platform. The bare first-party name is not what Bedrock expects." },
      { id: "D", text: "Create a new Anthropic API key in a workspace reserved for AWS traffic, and send that key.", why: "No Anthropic key, in any workspace, authenticates a request to Bedrock.", trap: "plausible-myth" },
      { id: "E", text: "Wrap the calls in retries with exponential backoff until Bedrock accepts the credentials.", why: "A rejected credential or model name is a permanent error. Retrying repeats it.", trap: "wrong-error-class" },
    ],
    correct: ["A", "C"],
    lesson: "Same model, different door: the cloud's credentials and the cloud's name for the model.",
  },
  {
    id: "x2-02",
    objective: "2.2",
    principle: "origin-layer",
    stem: "An IT-helpdesk assistant uses the Messages API's MCP connector, a beta feature: each request lists the company's remote ticketing MCP server under `mcp_servers`, and Anthropic's side connects to it. The team built and tested against the Claude API. The customer's contract requires Google Cloud Vertex AI, where the connector is not offered. What is the most appropriate design for the Vertex AI deployment?",
    options: [
      { id: "A", text: "Keep the requests unchanged and send the connector's beta header on Vertex AI so that the feature is switched on there.", why: "A header can't enable a feature the platform doesn't offer.", trap: "plausible-myth" },
      { id: "B", text: "Connect to the MCP server from the team's own back end and pass its tools to Claude as ordinary client tools.", why: "Plain tool use works on every platform. The back end becomes the MCP client and executes the calls. Then test on Vertex AI itself." },
      { id: "C", text: "Call the Claude API once to open the MCP connection, then reuse that open connection from the Vertex AI requests.", why: "The connector works inside one first-party request. Nothing carries over to another platform.", trap: "plausible-myth" },
      { id: "D", text: "Describe the ticketing server's tools in the system prompt and let Claude write out each of its calls as plain text.", why: "Trades structured tool calls for free text that your code has to parse and trust.", trap: "underbuilt" },
    ],
    correct: "B",
    lesson: "A beta feature exists only where the platform offers it. Rebuild on what is available there, and test there.",
  },
  {
    id: "x2-03",
    objective: "2.2",
    principle: "cause-not-symptom",
    stem: "A support service keeps one shared setting, `MODEL=claude-sonnet-5-5`, for all environments. Dev calls the Claude API directly. Production calls Microsoft Foundry, where the platform team created a deployment named `support-prod` for that model. Production requests fail with a deployment-not-found error, while dev works. What should change?",
    options: [
      { id: "A", text: "Add the `anthropic.` provider prefix to the shared value so that both of the platforms can resolve it.", why: "That prefix is Amazon Bedrock's convention. Foundry looks for a deployment name, and the Claude API for the bare ID.", trap: "plausible-myth" },
      { id: "B", text: "Pin a dated snapshot of the model in the shared value, because Foundry only resolves exact versions.", why: "Foundry resolves the `model` value against your deployments, not against snapshot dates.", trap: "plausible-myth" },
      { id: "C", text: "Retry the failing production requests with backoff until the new deployment has finished propagating.", why: "The name doesn't match any deployment. Waiting won't make it match.", trap: "wrong-error-class" },
      { id: "D", text: "Make the model string per-environment config; on Foundry, send the deployment name `support-prod`.", why: "On Foundry the `model` parameter is the deployment name, which only defaults to the model ID. How a model is named is platform config." },
    ],
    correct: "D",
    lesson: "The model string is per-platform config: on Foundry, `model` is your deployment name.",
  },

  // ───────────────────────────── 2.3 Configuration and SDLC Integration ─────────────────────────────
  {
    id: "x2-04",
    objective: "2.3",
    principle: "deterministic",
    stem: "A team's Claude Code plugin, `deploy-kit`, calls an MCP tool provided by another plugin, `secrets-vault`. Its `plugin.json` contains `\"dependencies\": [\"secrets-vault\"]`. Last week `secrets-vault` 3.0 renamed that tool, and `deploy-kit` broke for every developer whose plugins updated. The team has tested against the 2.1 releases only. Which change prevents a repeat?",
    options: [
      { id: "A", text: "Declare the dependency with a version range: `{ \"name\": \"secrets-vault\", \"version\": \"~2.1.0\" }`.", why: "A bare name accepts any release. A range keeps users on the releases the team tested, and the team widens it after testing a newer one." },
      { id: "B", text: "Remove `secrets-vault` from `dependencies` so that its updates no longer reach the users of `deploy-kit`.", why: "The entry is what gets the dependency installed. Removing it stops no update and breaks fresh installs.", trap: "plausible-myth" },
      { id: "C", text: "Add a note to the plugin's README asking developers not to update `secrets-vault` beyond the 2.1 releases.", why: "A request to every developer, enforced by nothing.", trap: "ask-nicely" },
      { id: "D", text: "Copy the `secrets-vault` MCP server into `deploy-kit` so that it no longer needs the other plugin at all.", why: "A private fork to maintain forever, when one constraint in the manifest does the job.", trap: "overbuilt" },
    ],
    correct: "A",
    lesson: "A plugin dependency without a version range accepts any release. Constrain it to what you tested.",
  },
  {
    id: "x2-05",
    objective: "2.3",
    principle: "origin-layer",
    stem: "A tech lead makes two changes. In the repository's committed `.claude/settings.json` she adds a PostToolUse hook that runs the formatter. In her own `~/.claude/settings.json` she adds a deny rule for `Bash(git push *)`. The team uses Claude Code locally, in cloud sessions started from the web, and in a CI job that runs `claude --bare -p`. Which statements about the effect of these changes are correct?",
    options: [
      { id: "A", text: "Cloud sessions on the repository apply her deny rule, because user settings follow her account.", why: "A cloud session works on a fresh clone and doesn't read `~/.claude`.", trap: "plausible-myth" },
      { id: "B", text: "Teammates get the formatter hook only after copying it into their own `settings.local.json`.", why: "The shared project file is committed. Pulling the repository is enough.", trap: "plausible-myth" },
      { id: "C", text: "Teammates' local sessions run the formatter hook once they pull; her deny rule stays on her machine.", why: "Committed project settings reach everyone who has the repository. User settings reach only that user's machine." },
      { id: "D", text: "Her user-level deny rule also applies to her teammates' local sessions, because deny rules merge across scopes.", why: "Rules merge across the scopes one session loads. Her user file is loaded only on her machine.", trap: "plausible-myth" },
      { id: "E", text: "The CI job does not run the formatter hook, because bare mode never runs hooks.", why: "`--bare` skips auto-discovery and runs no hooks, so this environment loses the formatting step." },
    ],
    correct: ["C", "E"],
    lesson: "Each environment loads a different slice of config: ask which files it reads before predicting the effect.",
  },
];

export const checkpoint: Record<number, Question[]> = {
  9: [
    {
      id: "x9-01",
      objective: "1.1",
      principle: "simplest-architecture",
      stem: "A payroll provider files a year-end tax form for each of 30,000 employees. Product proposes an autonomous agent with lookup and filing tools. Five facts about the task are listed below. Which of them argue for a fixed workflow rather than an agent?",
      options: [
        { id: "A", text: "The source documents arrive as scanned PDFs rather than as structured records.", why: "Input format. A workflow step reads a PDF as well as an agent does.", trap: "plausible-myth" },
        { id: "B", text: "Every form goes through the same seven steps, always in the same order.", why: "The path can be specified in advance, so code can own the control flow." },
        { id: "C", text: "One of the steps needs a tool call to look up the employee's tax table.", why: "Workflows call tools too. Using a tool doesn't make something an agent.", trap: "plausible-myth" },
        { id: "D", text: "A filed form cannot be withdrawn, and nobody reviews it before submission.", why: "The cost of an error is high and nothing catches it, which is exactly when the model shouldn't choose the path." },
        { id: "E", text: "Volume peaks in January, when most of the year's forms have to be filed.", why: "Timing shapes capacity planning, not who decides the next step.", trap: "wrong-layer" },
      ],
      correct: ["B", "D"],
      lesson: "Steps known in advance, and errors nobody can catch: two separate reasons to stay with a workflow.",
    },
    {
      id: "x9-02",
      objective: "2.2",
      principle: "measure-first",
      stem: "A team builds a document-analysis service. Developers will work against the Claude API with an Anthropic API key, but the product ships on Google Cloud Vertex AI. The design currently relies on the Files API and on Message Batches. Which practices prevent surprises at release?",
      options: [
        { id: "A", text: "Check every feature the design relies on against Vertex AI's availability before building on it.", why: "Neither the Files API nor Message Batches is offered on Vertex AI. That is cheap to learn at design time." },
        { id: "B", text: "Store the Anthropic API key in the Vertex AI project so that both environments share one credential.", why: "Vertex AI authenticates with Google Cloud credentials and IAM. The Anthropic key isn't used there.", trap: "plausible-myth" },
        { id: "C", text: "Use the Claude Code alias `sonnet` as the model name so that both platforms resolve the same version.", why: "Aliases move and resolve differently per provider. Each platform needs its own exact identifier.", trap: "plausible-myth" },
        { id: "D", text: "Assume parity because the model is the same, and wrap any call that fails in retries with backoff.", why: "A feature the platform doesn't offer fails every time. Retries can't create it.", trap: "wrong-error-class" },
        { id: "E", text: "Run the regression eval and the integration tests against Vertex AI itself before each release.", why: "Only a run on the platform you ship to shows what that platform accepts and how it behaves." },
      ],
      correct: ["A", "E"],
      lesson: "Check feature availability for the platform you ship to, and evaluate and test on that platform.",
    },
  ],
};
