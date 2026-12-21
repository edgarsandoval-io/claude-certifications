import type { ExamCase, Question } from "../../types";

/**
 * Architect path · Scenario 4 (Developer Productivity with Claude) mock bank: 30 items.
 * Structure: 22 stand-alone questions, then two cases of 4 linked questions each (Case A, Case B).
 * Mix: Domain 1 ×10 (1.1 ×2, 1.2 ×2, 1.3 ×1, 1.4 ×1, 1.5 ×2, 1.6 ×1, 1.7 ×1), Domain 2 ×11 (2.1 ×2, 2.3 ×2, 2.4 ×4, 2.5 ×3),
 * Domain 3 ×7 (3.1 ×1, 3.2 ×2, 3.3 ×1, 3.4 ×1, 3.5 ×1, 3.6 ×1), Domain 5 ×2 (5.4 ×2, both in Case A).
 * A mock half takes the stand-alone questions at even or odd index plus one whole case, so the
 * stand-alone questions are ordered in pairs to give both halves a similar objective mix.
 * Three items are multiple-response (05, 12, 17).
 */
export const cases: Record<string, ExamCase> = {
  "s4-case-a": {
    title: "Mapping settle-core before the migration",
    text: [
      "A six-person platform team has five weeks to plan the migration of `settle-core`, a 3,100-file monolith that none of them wrote. They use an Agent SDK agent with Read, Grep, Glob and Bash, plus a code-graph MCP server whose `find_references` tool resolves re-exports and aliased imports. Its description reads \"Finds references.\"",
      "Each engineer works in one long session of two to three hours. Traces show that by the 90-minute mark about 70% of the context is raw Grep output and file contents. Early in Tuesday's session the agent explained that `LedgerPoster` owns posting; later the same day it answered that \"a service class typically handles posting\". On Thursday another engineer started a new session, and the agent spent 40 minutes establishing the same three modules again.",
      "Of 212 questions about who calls a function, the agent used Grep for 203 and `find_references` for 9. Several Grep-based caller lists missed call sites that go through `ledger/index.ts`, which re-exports `postEntry` as `post`. Grep is also the right tool for about half of all requests, such as locating an error message or a config key.",
    ],
  },
  "s4-case-b": {
    title: "The endpoint generator",
    text: [
      "Fourteen engineers on a payments API use a project skill, `/new-endpoint`, in Claude Code. It surveys the existing endpoints, then generates a handler, a DTO, a mapper for the legacy fixed-width records, and tests. The agent needs Bash for `npm test` and `npm run lint`. A nightly CI job also runs `claude -p` to add tests for endpoints that have none.",
      "SKILL.md contains three input/output examples for the mapper, which ended an earlier inconsistency in date formats. The team's wiki lists 11 edge rules (empty fields, negative amounts, padding). Mappers still break some of them; the failures are found in human review, reported one at a time in messages such as \"still wrong for empty fields\", and take five rounds on average.",
      "Twice in 400 runs the agent ran `npm run db:reset` while trying to make tests pass, and wiped the shared development database. CLAUDE.md already forbids this in bold; the team lead says it must not be able to happen again. The survey step leaves about 48,000 tokens of file contents in the conversation. Reviewers reject 40% of the nightly job's tests: many only assert that a mock returns what it was given, and others repeat tests that already exist.",
    ],
  },
};

export const mock: Question[] = [
  // ───────────── 1.1 Agentic loops ─────────────
  {
    id: "as4-02",
    objective: "1.1",
    scenario: 4,
    principle: "origin-layer",
    stem: "To save tokens, the handler of a custom loop appends a short status line as each tool result, such as \"Read succeeded (412 lines)\", in place of the tool's output. The agent's explanations of legacy files read well, but in 6 of 10 spot checks they describe functions that the file doesn't contain. What is the fix?",
    options: [
      { id: "A", text: "Tell the model in the system prompt to say \"I don't know\" when it is unsure about a file.", why: "The model never saw the file, so it has nothing to be unsure about. The fault is in what the harness returns.", trap: "ask-nicely" },
      { id: "B", text: "Run the agent on a larger model, which is less likely to make up the contents of a file.", why: "No model can describe content that was never put in its context.", trap: "wrong-layer" },
      { id: "C", text: "Append each tool's actual output as the tool result, so that the model can reason from it.", why: "The model plans its next action and writes its answer from the tool results in the conversation. A status line gives it nothing to reason about, so it fills the gap." },
      { id: "D", text: "Have the agent read every file twice, and answer only when both status lines are identical.", why: "Two status lines carry as little content as one. The answer is still invented.", trap: "rarer-not-fixed" },
    ],
    correct: "C",
    lesson: "A tool result must carry what the tool returned. The model can only reason about what is in the conversation.",
  },
  {
    id: "as4-03",
    objective: "1.1",
    scenario: 4,
    principle: "simplest-architecture",
    stem: "The first version of the legacy-code explainer hard-codes its tool sequence: Glob for `**/*.java`, Read the first ten files, then summarize. It does well on \"give me an overview of this module\". It fails on \"where is the retry policy for the payment client configured?\"; the answer is in a YAML file that the sequence never opens. What change addresses this class of failure?",
    options: [
      { id: "A", text: "Add a second hard-coded sequence for configuration questions and a classifier that picks between the two.", why: "A decision tree handles the question types someone predicted. The next unanticipated question fails the same way.", trap: "rarer-not-fixed" },
      { id: "B", text: "Read the first fifty files in place of the first ten, so that more of the module is covered.", why: "More of the wrong files, at five times the context cost; the YAML file is still outside the pattern.", trap: "wrong-layer" },
      { id: "C", text: "Extend the Glob pattern to all file types and summarize everything that the pattern returns.", why: "Still a fixed sequence, now applied to an unmanageable amount of content.", trap: "wider-surface" },
      { id: "D", text: "Let the model choose each next tool call from the question and from the results it has so far.", why: "Exploration is model-driven decision-making: Claude reasons about which tool to call next from context, instead of following a pre-configured sequence." },
    ],
    correct: "D",
    lesson: "Open-ended exploration needs a model-driven loop, not a pre-configured tool sequence.",
  },

  // ───────────── 1.3 Context passing · 1.4 Enforcement ─────────────
  {
    id: "as4-05",
    objective: "1.3",
    scenario: 4,
    principle: "isolate-context",
    stem: "An explorer subagent maps a legacy module and reports 14 components with their files and line ranges. The coordinator then invokes a documentation subagent with the prompt \"Write reference docs for the modules we found.\" The result describes generic components that \"a system like this typically has\", with no file paths. Which changes fix the handoff?",
    options: [
      { id: "A", text: "Include the explorer's complete findings directly in the documentation subagent's prompt.", why: "A subagent's context must be provided explicitly in its prompt. It doesn't inherit the coordinator's history or earlier subagents' results." },
      { id: "B", text: "Rely on the shared memory between subagent invocations, and tell the documentation subagent to consult it.", why: "Subagents don't share memory between invocations. \"The modules we found\" refers to nothing the subagent can see.", trap: "plausible-myth" },
      { id: "C", text: "Pass the findings in a structured format that keeps file paths and line ranges separate from descriptions.", why: "Structured data that separates content from metadata preserves attribution, so the docs can cite the exact files and lines." },
      { id: "D", text: "Raise the documentation subagent's output token limit, so that it has room to write specific details.", why: "It has no specific details to write, however much room it gets.", trap: "wrong-layer" },
      { id: "E", text: "Have the documentation subagent send its questions about the module straight to the explorer subagent.", why: "Subagent communication goes through the coordinator. Direct side channels lose observability and control.", trap: "wider-surface" },
    ],
    correct: ["A", "C"],
    lesson: "Pass prior findings to a subagent explicitly, in a structure that keeps paths and lines attached.",
  },
  {
    id: "as4-06",
    objective: "1.4",
    scenario: 4,
    principle: "deterministic",
    stem: "The scaffolding agent finishes a new service by calling `register_route`, which makes it reachable in staging. Policy says a route may be registered only after `run_contract_tests` has passed for that service. The tool description and the system prompt both state this, with two examples. Of 520 runs last month, 11 registered a route with the tests failing or not run, and one exposed an unauthenticated endpoint. What change meets the policy?",
    options: [
      { id: "A", text: "Rewrite the `register_route` description to open with the precondition, and add a third example to it.", why: "The cheapest change, and the tempting one. The rule is already stated twice with examples and 11 runs ignored it; wording lowers the rate, and the policy allows no exceptions.", trap: "underbuilt" },
      { id: "B", text: "Force `run_contract_tests` with `tool_choice` on the first request, so that every run begins with it.", why: "Forcing a call guarantees that the tests run, not that they pass, and it does nothing to hold back `register_route` later in the run.", trap: "wrong-layer" },
      { id: "C", text: "Add a reviewer subagent that reads each finished transcript and reports any route registered too early.", why: "Finds the violation after the route is already reachable in staging. The policy asks that it does not happen.", trap: "rarer-not-fixed" },
      { id: "D", text: "Add a gate in the loop's code that rejects `register_route` until the tests have passed for that service.", why: "A programmatic prerequisite blocks the downstream tool call until the earlier step has completed. It is more to build than a sentence, and it is the only option here that holds on every run." },
    ],
    correct: "D",
    lesson: "When a step must never run before another, block it in code. Instructions and examples leave a failure rate above zero.",
  },

  // ───────────── 1.6 Task decomposition · 1.5 Hooks ─────────────
  {
    id: "as4-08",
    objective: "1.6",
    scenario: 4,
    principle: "simplest-architecture",
    stem: "Engineers ask the agent questions such as \"why does checkout latency spike on Mondays?\" about a codebase they don't know. The agent runs a fixed pipeline: list the controllers, read each one, summarize. For the Monday question it produced an accurate summary of the controllers and nothing about the weekly report job that turned out to hold a table lock. What decomposition fits this kind of request?",
    options: [
      { id: "A", text: "Keep the pipeline and add fixed steps for services, repositories, scheduled jobs and configuration.", why: "A longer fixed pipeline reads more of everything for every question and still can't follow a lead.", trap: "overbuilt" },
      { id: "B", text: "An adaptive plan, in which each step's findings determine which subtasks are generated next.", why: "Open-ended investigation needs dynamic decomposition: what is discovered at each step decides where to look next." },
      { id: "C", text: "A single prompt containing as much of the repository as fits, with the question at the end.", why: "No decomposition at all: attention is spread over everything, and the relevant job may not even fit.", trap: "underbuilt" },
      { id: "D", text: "Run the same fixed pipeline three times over different directories and merge the summaries.", why: "Three fixed passes summarize three areas; none of them investigates the question.", trap: "rarer-not-fixed" },
    ],
    correct: "B",
    lesson: "Investigations can't be scripted in advance: generate subtasks from what each step finds.",
  },
  {
    id: "as4-31",
    objective: "1.5",
    scenario: 4,
    principle: "deterministic",
    stem: "The agent answers questions such as \"which deploy preceded the first failing build?\" from two MCP servers. A PostToolUse hook, registered with `matcher: \"mcp__ci__.*\"`, rewrites timestamps to ISO 8601. A trace shows `mcp__ci__get_build` returning `\"started\": \"2026-03-02T09:14:00Z\"` and `mcp__deploys__list_deploys`, from a community server, returning `\"at\": 1772442120`. In 8% of answers the agent names the wrong deploy. What change fixes this?",
    options: [
      { id: "A", text: "Add a system prompt note that deploy times are epoch seconds, with the steps for converting them.", why: "Leaves the conversion to the model on every answer, which is the arithmetic it already gets wrong. The hook that does it in code exists.", trap: "ask-nicely" },
      { id: "B", text: "Widen the hook's matcher to the deploys tools, so that both results reach the model as ISO 8601.", why: "The normalizing hook is in place but only matches the CI server's tools. Covering the deploys tools gives the model one format, deterministically, with a one-line change." },
      { id: "C", text: "Fork the community deploys server, and change `list_deploys` so that it returns ISO 8601 strings.", why: "The team would maintain a fork of a standard server to get what one matcher pattern already provides.", trap: "overbuilt" },
      { id: "D", text: "Add a `build_timeline` tool to the CI server that merges builds and deploys into one ordered list.", why: "A new tool to design and maintain for one question type. Every other use of the deploy times still gets epoch numbers.", trap: "overbuilt" },
    ],
    correct: "B",
    lesson: "A PostToolUse hook normalizes only the tools its matcher covers. Check the matcher before you add anything new.",
  },

  // ───────────── 1.2 Coordinator–subagent orchestration ─────────────
  {
    id: "as4-11",
    objective: "1.2",
    scenario: 4,
    principle: "detect-dont-hide",
    stem: "The four subagents (explorer, dependency tracer, documentation writer, test generator) were written by different engineers. When the code index is briefly unavailable, the explorer retries for ten minutes, the tracer returns an empty dependency list as if nothing depended on the module, and the documentation writer leaves \"TODO\" in its output. In 1 run in 7 the engineer receives a confident answer built on partial data, and the logs don't show which part failed. What design change addresses this?",
    options: [
      { id: "A", text: "Let the subagents notify each other directly when the index is down, so that all of them wait.", why: "Subagent-to-subagent messages bypass the coordinator, which is the one place that could handle and record the failure.", trap: "wider-surface" },
      { id: "B", text: "Add a line to each subagent's prompt asking it to mention any problems it ran into.", why: "Four prompts, four interpretations. The tracer already believes that an empty list is an answer.", trap: "ask-nicely" },
      { id: "C", text: "Restart the whole run automatically whenever a subagent's output contains the word \"TODO\".", why: "Catches one of three symptoms and throws away the work of the subagents that succeeded.", trap: "wrong-error-class" },
      { id: "D", text: "Have every subagent report failures to the coordinator, which applies one recovery policy and logs it.", why: "In a hub-and-spoke design the coordinator handles errors for all subagents. That gives consistent handling and a log that shows what failed." },
    ],
    correct: "D",
    lesson: "Route failures through the coordinator: one error policy, one place to observe it.",
  },
  {
    id: "as4-12",
    objective: "1.2",
    scenario: 4,
    principle: "cause-not-symptom",
    stem: "Asked to \"document how order data flows through the legacy system\", the coordinator delegated three subtasks: \"the order REST API\", \"the order-creation controllers\" and \"order validation\". Two subagents returned the same findings on the same 11 controller files, and the run took 19 minutes. No subagent was assigned the nightly batch import or the message-queue consumers, which carry most of the order volume. Which changes address these problems?",
    options: [
      { id: "A", text: "Let the subagents message each other directly, so that each can see which files another has taken.", why: "Bypasses the coordinator, which is where the assignments are decided, and removes observability. The unassigned areas stay unassigned.", trap: "wider-surface" },
      { id: "B", text: "Have the coordinator partition the full scope, with one distinct entry path (API, import, queue) per subagent.", why: "The assignments overlapped in one area and left the others out. Distinct areas that together cover the topic remove the duplication and the unassigned paths." },
      { id: "C", text: "Run the three subtasks as they are on a faster model, so that the duplicated work costs less time.", why: "Makes the duplication cheaper, and leaves the import and the consumers unexamined.", trap: "changes-behavior" },
      { id: "D", text: "Have the coordinator delete the duplicate findings from the three outputs before it writes the document.", why: "Tidies up after the wasted work. Nothing is learned about the areas that nobody was given.", trap: "wrong-layer" },
      { id: "E", text: "Have the coordinator check the combined output for gaps and re-delegate targeted follow-up tasks.", why: "An iterative refinement loop: the coordinator evaluates coverage, sends targeted tasks for what is missing, and repeats until it is sufficient." },
    ],
    correct: ["B", "E"],
    lesson: "Coverage is the coordinator's job: partition the whole scope into distinct areas, then check the result for gaps and re-delegate.",
  },

  // ───────────── 2.5 Built-in tools ─────────────
  {
    id: "as4-15",
    objective: "2.5",
    scenario: 4,
    principle: "least-surface",
    stem: "`fixtures/replay.yaml` consists of 60 byte-identical 18-line request blocks and nothing else. For a new test, the agent has to raise `timeout: 30` to 60 in the 41st block only. Edit has failed three times, each time with a longer anchor, because the anchor text matched more than once. What should the agent do next?",
    options: [
      { id: "A", text: "Extend the Edit anchor into the neighbouring blocks until it includes text that occurs only once.", why: "Usually the right next try, but here the neighbours are identical copies. An anchor is unique only if it reproduces practically the whole file, and at that point it is a Write.", trap: "wrong-error-class" },
      { id: "B", text: "Run a global Bash `sed` substitution of every `timeout: 30` in the file, which needs no anchor.", why: "A pattern substitution has the same problem as the anchor: the pattern occurs 60 times, and all 60 blocks are rewritten.", trap: "wider-surface" },
      { id: "C", text: "Read the whole file, then Write it back with the 41st block changed and every other line intact.", why: "When Edit cannot find unique anchor text, Read followed by Write is the reliable fallback: the agent sees the whole file and changes the one block by its position." },
      { id: "D", text: "Call Edit with the single line as anchor and its replace-all setting, so that the match can't fail.", why: "The call succeeds and changes all 60 blocks. Only the 41st may change.", trap: "wider-surface" },
    ],
    correct: "C",
    lesson: "Edit needs a unique anchor. When no anchor can be unique, fall back to Read plus Write.",
  },
  {
    id: "as4-32",
    objective: "2.5",
    scenario: 4,
    principle: "cause-not-symptom",
    stem: "Before deleting the deprecated `parseLegacyDate` from `lib/dates.ts`, the agent ran Grep for the name, found 6 callers and migrated them. After the deletion, 23 other files broke: they import `toDate` from `shared/time/index.ts`, which re-exports the function under that name. A third of the repository is untyped scripts that no build step checks. How should the agent find callers before the next removal?",
    options: [
      { id: "A", text: "List every name the function is exported under, through the wrapper modules, then Grep for each name.", why: "Callers reach a function under whatever names wrapper modules re-export it. Identify all the exported names first, then search for each across the codebase." },
      { id: "B", text: "Grep with the looser pattern `parse.*Date|legacy.*date`, and review every line that the pattern returns.", why: "`toDate` matches neither alternative. An alias is found by reading the re-export, not by guessing at its spelling.", trap: "rarer-not-fixed" },
      { id: "C", text: "Delete the function, run the build, and migrate each of the files that the compiler reports as broken.", why: "Works for typed code. The untyped third of the repository is checked by no build step, so its callers would fail at run time.", trap: "underbuilt" },
      { id: "D", text: "Read each file that imports anything from `lib/` or `shared/`, and check its calls one line at a time.", why: "Reads hundreds of files in full for something a few content searches answer once the names are known.", trap: "overbuilt" },
    ],
    correct: "A",
    lesson: "A function can be called under other names. Find every exported name through the wrapper modules, then Grep for each.",
  },

  // ───────────── 2.4 MCP server integration ─────────────
  {
    id: "as4-17",
    objective: "2.4",
    scenario: 4,
    principle: "least-surface",
    stem: "A security review of the repository's committed `.mcp.json` finds two problems. The Sentry server's entry contains the token itself, which has been in the git history for three months. And one engineer's `scratch-notes` server is listed there, so every teammate's agent loads seven note-taking tools that only he uses. Which changes give the right setup?",
    options: [
      { id: "A", text: "Replace the token in `.mcp.json` with a `${SENTRY_TOKEN}` reference that each engineer's environment supplies.", why: "Environment variable expansion keeps the shared server definition in version control and the credential out of it. (The exposed token also has to be rotated.)" },
      { id: "B", text: "Add `.mcp.json` to `.gitignore`, so that neither the token nor the server list is committed any longer.", why: "Ends the leak by ending the sharing: a fresh clone no longer gets the team's servers.", trap: "underbuilt" },
      { id: "C", text: "Move all of the servers to each engineer's `~/.claude.json`, so that nothing sensitive is in the repository.", why: "Every engineer now maintains a private copy of servers that the whole team needs.", trap: "wrong-layer" },
      { id: "D", text: "Move the `scratch-notes` server out of the project file and into its owner's `~/.claude.json`.", why: "User scope is the place for a personal server: available to him in every session, and absent from everyone else's." },
      { id: "E", text: "Add a line to the project CLAUDE.md telling agents to leave the note-taking tools to their owner.", why: "The seven tools are still loaded into every teammate's session, and ignoring them is left to the model.", trap: "ask-nicely" },
    ],
    correct: ["A", "D"],
    lesson: "Project `.mcp.json` holds the team's servers, with `${VAR}` for secrets. A personal server goes in its owner's `~/.claude.json`.",
  },
  {
    id: "as4-19",
    objective: "2.4",
    scenario: 4,
    principle: "simplest-architecture",
    stem: "Last year the team wrote its own MCP server for GitHub. It covers six standard operations and has broken three times in two months after API changes. Engineers now want two additions: posting review comments, and a check against the company's in-house release-freeze calendar before the agent opens a pull request. An engineer proposes a sprint to rewrite the server with both. What is the better course?",
    options: [
      { id: "A", text: "Approve the rewrite, and add both features to the team's server so that one server covers every need.", why: "Keeps the team maintaining a copy of a standard integration, the part that broke three times, in order to host one team-specific tool.", trap: "overbuilt" },
      { id: "B", text: "Use a community GitHub server for the standard operations, and a small custom one for the freeze check.", why: "A standard integration is better taken from an existing community server. Custom servers are for workflows only the team has, and the freeze calendar is one. Both servers' tools are available together." },
      { id: "C", text: "Fork a community GitHub server, and add the freeze-calendar tool inside the fork so that it ships as one.", why: "The team now owns a fork that must be merged with upstream after every API change, which is the maintenance it wanted to shed.", trap: "wrong-layer" },
      { id: "D", text: "Use a community GitHub server only, and note the current freeze dates in the project CLAUDE.md each week.", why: "A weekly manual copy is stale the day the calendar changes. The check before a pull request needs the live calendar.", trap: "underbuilt" },
    ],
    correct: "B",
    lesson: "Take standard integrations from community MCP servers, and write a custom server only for the part that is specific to your team.",
  },

  // ───────────── 2.1 Tool interface design ─────────────
  {
    id: "as4-20",
    objective: "2.1",
    scenario: 4,
    principle: "origin-layer",
    stem: "The team's own MCP tool `find_owner(path)` is described as \"Finds the owner of a file.\" It returns a team slug such as `payments-core`. The agent treats the slug as a person: it writes \"ask @payments-core\" in its answers, and in 30% of runs it passes the slug to `get_user`, which fails. What is the most proportionate first change?",
    options: [
      { id: "A", text: "Add a PostToolUse hook that rewrites each result to `team:payments-core` before the model sees it.", why: "A hook to patch the output of one tool that the team owns. Hooks earn their place when formats from several tools must be normalized or a rule must be guaranteed.", trap: "overbuilt" },
      { id: "B", text: "Add a line to the system prompt: \"Owners returned by tools are teams, not individual people.\"", why: "The same effort as the key, one sentence, so locality decides: the fact belongs in the tool description, where every agent that uses the tool sees it. A system prompt line covers this one agent.", trap: "wrong-layer" },
      { id: "C", text: "State in the description what it returns: a team slug, with an example, not a person's user name.", why: "A description should cover expected outputs as well as inputs. Once the agent knows it gets a team slug, it stops treating it as a user, and the change is one sentence." },
      { id: "D", text: "Change the tool to return the slug together with each team member's profile on every single call.", why: "Bloats every result to avoid one sentence of description, and still doesn't say which field is what.", trap: "wider-surface" },
    ],
    correct: "C",
    lesson: "A tool description covers outputs too. Say what comes back before you reach for a hook.",
  },
  {
    id: "as4-21",
    objective: "2.1",
    scenario: 4,
    principle: "origin-layer",
    stem: "Since Tuesday the agent runs the nine-minute suite through `run_tests` when engineers ask things like \"which tests cover the parser?\". Before Tuesday, 2 of 400 such questions triggered a run; since then, 61 of 180. The tool descriptions have not changed since March. Tuesday's release added a \"Testing\" section to the system prompt and upgraded a dependency of the Grep tool. Where should the fix be made?",
    options: [
      { id: "A", text: "In the new system prompt section: find wording that ties the word \"tests\" to `run_tests`, and reword it.", why: "Selection was reliable with the same descriptions until the system prompt changed. Keyword-sensitive instructions there can override well-written tool descriptions, so that section is the place to review." },
      { id: "B", text: "In the `run_tests` description: add a list of the kinds of question the tool should not be used for.", why: "The description is unchanged and worked for 398 of 400 questions. Lengthening it leaves in place whatever changed on Tuesday.", trap: "wrong-layer" },
      { id: "C", text: "In a PreToolUse hook: block `run_tests` unless the request contains the word \"run\" or \"execute\".", why: "Keyword matching in code to cancel a keyword rule in the prompt. It also blocks legitimate requests such as \"check that the suite passes\".", trap: "overbuilt" },
      { id: "D", text: "In the dependencies: roll back the upgrade under the Grep tool, since it shipped on the same day.", why: "Same day, but the symptom is which tool the model selects, and it selects from the system prompt and the tool descriptions. A library under Grep changes how Grep runs, not when `run_tests` is chosen.", trap: "wrong-layer" },
    ],
    correct: "A",
    lesson: "When selection goes wrong although the descriptions are good and unchanged, review the system prompt for keyword-triggered rules.",
  },

  // ───────────── 2.3 Tool distribution and tool_choice ─────────────
  {
    id: "as4-23",
    objective: "2.3",
    scenario: 4,
    principle: "least-surface",
    stem: "The documentation subagent has only Write. Each time it needs a function's signature it ends its turn with a request; the coordinator invokes the explorer subagent and then re-invokes documentation. A 40-function page takes 22 minutes, most of it in these hand-offs. In the traces, 9 requests in 10 name the file and want one signature; the rest need a call chain traced with the code-graph server. What change cuts the overhead while keeping the two roles separate?",
    options: [
      { id: "A", text: "Merge the documentation and explorer subagents into one agent that holds both prompts and both tool sets.", why: "Removes the hand-offs by removing the separation the stem asks to keep, and gives a writer the explorer's whole tool set.", trap: "wider-surface" },
      { id: "B", text: "Give it Read and Grep for signature lookups, and leave call-chain tracing to the explorer, via the coordinator.", why: "Scoped cross-role tools for the high-frequency need: the 9 in 10 simple lookups lose their hand-offs, and call-chain tracing is left to the explorer, via the coordinator." },
      { id: "C", text: "Add `Task` to its tools, so that it can invoke the explorer itself without going back to the coordinator.", why: "Still one subagent invocation per signature, and now outside the coordinator, which loses its view of what was delegated.", trap: "wrong-layer" },
      { id: "D", text: "Have the coordinator run several explorer subagents in parallel, so that a page's lookups overlap in time.", why: "The requests arrive one at a time as the page is written, so there is nothing to run in parallel. Every signature still costs a full hand-off.", trap: "rarer-not-fixed" },
    ],
    correct: "B",
    lesson: "Give an agent a scoped tool for its frequent simple need, and route the complex cases through the coordinator.",
  },
  {
    id: "as4-35",
    objective: "2.3",
    scenario: 4,
    principle: "deterministic",
    stem: "The team's scaffolding agent runs its own loop on the Claude API with three tools: `load_service_template`, `write_file` and `register_route`. Compliance requires every new service to start from the registry template, which carries the license header and the security middleware. In 6% of runs the model skips the template and writes files from memory, although the tool description says \"call this first\". What change meets the requirement?",
    options: [
      { id: "A", text: "Rewrite the description of `load_service_template` to explain why it must come first, with an example.", why: "The description already says so, and 6% of runs ignore it. A better description lowers the rate; compliance needs every run.", trap: "ask-nicely" },
      { id: "B", text: "Set `tool_choice: \"any\"` on the first request, so that the model must call a tool before it answers.", why: "`any` guarantees that some tool is called, not which one. The first call can still be `write_file`.", trap: "underbuilt" },
      { id: "C", text: "Force `load_service_template` with `tool_choice` on the first request, then go on in follow-up turns.", why: "Forced tool selection guarantees that a specific tool is called first. The remaining steps run in follow-up turns with the template in the conversation." },
      { id: "D", text: "Add few-shot examples to the system prompt in which every run begins by loading the template.", why: "Examples make the right order more likely. The requirement is a guarantee, and examples can't give one.", trap: "rarer-not-fixed" },
    ],
    correct: "C",
    lesson: "When a specific tool must run first on every run, force it with `tool_choice`. A description can only make it likely.",
  },

  // ───────────── 3.1 CLAUDE.md hierarchy · 1.7 Session state ─────────────
  {
    id: "as4-25",
    objective: "3.1",
    scenario: 4,
    principle: "cause-not-symptom",
    stem: "`legacy/bridge/` holds fixed-width COBOL interface files with strict rules, such as leaving columns 1 to 6 untouched. A senior engineer's agent has followed these rules for months; yesterday a new hire's agent reformatted two bridge files. `/memory` in her session lists `~/.claude/CLAUDE.md` and `./CLAUDE.md`; in his, only `./CLAUDE.md`. Running `git grep \"columns 1 to 6\"` in the repository returns nothing. What is the right fix?",
    options: [
      { id: "A", text: "Commit the rules to the repository, as `legacy/bridge/CLAUDE.md` or a `paths` rule for `legacy/bridge/**`.", why: "The rules exist only in her user-level file, which is not shared through version control. Either project-level form reaches every engineer who clones and applies to work in that directory." },
      { id: "B", text: "Have the new hire copy her `~/.claude/CLAUDE.md` into his own home directory, and keep the two in sync.", why: "Works for him today. The next hire has the same gap, and personal copies drift apart with nothing to keep them equal.", trap: "rarer-not-fixed" },
      { id: "C", text: "Add `@import ~/.claude/CLAUDE.md` to the root CLAUDE.md, so that every engineer's session loads the rules.", why: "That path resolves to each engineer's own home file. His has no bridge rules, so his session imports nothing useful.", trap: "wrong-layer" },
      { id: "D", text: "Commit a `/bridge-rules` skill to `.claude/skills/`, for engineers to invoke before they edit bridge files.", why: "Shared, but loaded only when someone remembers to invoke it. Rules for every change in a directory should load without a manual step.", trap: "underbuilt" },
    ],
    correct: "A",
    lesson: "Instructions one teammate has and another lacks usually live in a user-level file. `/memory` shows it; the fix is to commit them at project level.",
  },
  {
    id: "as4-10",
    objective: "1.7",
    scenario: 4,
    principle: "isolate-context",
    stem: "From one 90-minute analysis session of the legacy billing module, an engineer wants to pursue two lines of work at once: a rewrite of the tax code and a database migration. She resumed that session in two terminals and worked in both, so both wrote to the same session. When she resumes it the next day, several turns of the migration planning are missing from the history, and what remains is mixed with the tax rewrite. What should she have done?",
    options: [
      { id: "A", text: "Forked the analysis session once for each line of work, so that each has its own independent branch.", why: "`fork_session` creates independent branches from a shared baseline. Each line keeps the analysis and never sees the other's turns." },
      { id: "B", text: "Resumed it in one terminal only, and alternated between the two lines of work in that conversation.", why: "Both lines still share one history, and each influences the other.", trap: "wrong-layer" },
      { id: "C", text: "Started two new sessions, and repeated the 90-minute analysis separately in each of them.", why: "Pays for the analysis twice, and the two baselines will not be identical.", trap: "overbuilt" },
      { id: "D", text: "Told the agent in each terminal to disregard any messages that concern the other topic.", why: "Both terminals still write to the same session. An instruction doesn't separate them.", trap: "ask-nicely" },
    ],
    correct: "A",
    lesson: "Two lines of work from one baseline need two forks, not one session resumed twice.",
  },

  // ───────────── 3.3 Path-specific rules · 2.4 MCP resources ─────────────
  {
    id: "as4-24",
    objective: "3.3",
    scenario: 4,
    principle: "cause-not-symptom",
    stem: "`.claude/rules/tests.md` tells the agent to use the in-memory database fake and the `buildFixture` helpers. Its frontmatter is `paths: [\"**/*.ts\"]`. Since the rule was added, generated service code under `services/*/src/` has started importing the in-memory fake, and two such services reached staging. Test files are named `*.test.ts` and sit next to the code they test. What change most effectively fixes this?",
    options: [
      { id: "A", text: "Move the rule into the root CLAUDE.md, under a heading that says it concerns tests only.", why: "Loads the test conventions in every session and relies on the model to infer when they apply.", trap: "wrong-layer" },
      { id: "B", text: "Copy the rule into a CLAUDE.md in each directory that currently contains test files.", why: "A directory-level file also applies to the production code in the same directory, and new directories get no copy.", trap: "overbuilt" },
      { id: "C", text: "Add a first line to the rule file saying that it applies to test files and to nothing else.", why: "The rule still loads for every TypeScript file. A sentence makes misuse less frequent.", trap: "ask-nicely" },
      { id: "D", text: "Narrow the glob to `**/*.test.ts`, so that the rule loads only when a test file is being edited.", why: "A path-scoped rule loads for the files its glob matches. `**/*.ts` matches production code, and `**/*.test.ts` matches tests wherever they sit." },
    ],
    correct: "D",
    lesson: "A rule applies wherever its glob matches. Scope it to the files it is about.",
  },
  {
    id: "as4-34",
    objective: "2.4",
    scenario: 4,
    principle: "simplest-architecture",
    stem: "The database-schema MCP server gives the agent two tools, `list_tables` and `describe_table`. The warehouse has 240 tables with names like `fct_ord_ln_v3`. Traces show a median of 7 calls per question spent only on finding which tables are relevant, before any is described in full. The schema changes about once a month. What change best reduces these calls?",
    options: [
      { id: "A", text: "Add a `search_tables(pattern)` tool that matches table names, so that the agent can search by a word.", why: "Still exploration by tool call, and it matches against names like `fct_ord_ln_v3`: a word from the question rarely appears in them, so each miss costs another call.", trap: "rarer-not-fixed" },
      { id: "B", text: "Expose a catalog of the tables, each with a one-line summary, as an MCP resource the agent reads.", why: "MCP resources expose content catalogs such as database schemas, so the agent sees what data exists without exploratory tool calls. The server keeps the catalog current." },
      { id: "C", text: "Paste the full DDL of all 240 tables into the project CLAUDE.md, so that it is loaded in every session.", why: "Thousands of lines loaded into every session, including those that never touch the warehouse, and stale after next month's change.", trap: "overbuilt" },
      { id: "D", text: "Have `list_tables` return every table's full column list, so that `describe_table` is rarely needed.", why: "Each call now returns the columns of all 240 tables. The agent pays for the whole schema to find the three tables it needs.", trap: "changes-behavior" },
    ],
    correct: "B",
    lesson: "When an agent spends calls finding out what exists, expose the catalog as an MCP resource.",
  },

  // ───────────── 3.2 Skills · 3.4 Plan mode vs direct execution ─────────────
  {
    id: "as4-28",
    objective: "3.2",
    scenario: 4,
    principle: "deterministic",
    stem: "The `/add-license-headers` skill should read source files and insert a header comment. During one run the agent decided to \"clean up\" afterwards and executed `git push --force` on the engineer's branch. The team wants to make sure the skill can't run commands like that, however a run unfolds. The skill itself needs no shell commands. What should they change?",
    options: [
      { id: "A", text: "Add `allowed-tools` to the skill's frontmatter, limited to the file read and edit tools it needs.", why: "The exam guide keys `allowed-tools` as the frontmatter that restricts tool access during skill execution. (Current Claude Code docs describe it as pre-approving the listed tools and add `disallowed-tools` to remove tools.)" },
      { id: "B", text: "Add a sentence to SKILL.md that says the skill must never run git commands or other shell commands.", why: "An instruction lowers the odds. The requirement is that it cannot happen, and Bash stays available.", trap: "ask-nicely" },
      { id: "C", text: "Add `context: fork` to the frontmatter, so that the skill's commands run in an isolated sub-agent.", why: "A forked context isolates the conversation. A command run from it has the same effect on the branch.", trap: "plausible-myth" },
      { id: "D", text: "Add a PreToolUse hook to the project that blocks any Bash command which contains `git push`.", why: "Blocks one command out of many that could do damage. The skill needs no shell at all, so leaving Bash out covers all of them with nothing to maintain.", trap: "overbuilt" },
    ],
    correct: "A",
    lesson: "Limit what a skill can do with `allowed-tools`, not with a sentence in its instructions.",
  },
  {
    id: "as4-30",
    objective: "3.4",
    scenario: 4,
    principle: "simplest-architecture",
    stem: "The team's wrapper starts every agent task in plan mode. Over a month, 70% of tasks were single-file edits with a named target, such as a default for `REQUEST_TIMEOUT_MS` in `config/loader.ts`, and each waited about four minutes for exploration and plan approval. The other 30% touched many files; two library migrations done before the wrapper existed had to be redone. What policy fits?",
    options: [
      { id: "A", text: "Keep plan mode for every task: four minutes are a fair price for never having to repeat a migration.", why: "Plan mode prevents rework on complex changes. On a named line in a named file there is no rework to prevent, and 70% of tasks pay for it.", trap: "overbuilt" },
      { id: "B", text: "Start every task in direct execution, and switch to plan mode only when the agent meets complexity.", why: "For a migration the complexity is known from the request. Finding it halfway through is the rework that the two redone migrations already showed.", trap: "underbuilt" },
      { id: "C", text: "Use direct execution for the well-scoped single-file edits, and keep plan mode for multi-file work.", why: "Direct execution suits simple changes with clear scope. Plan mode is for large-scale, multi-file or architectural work, where exploring and designing first prevents rework." },
      { id: "D", text: "Drop plan mode, and send every task through the Explore subagent before the first edit is made.", why: "Explore keeps verbose discovery out of the main context. It adds discovery to one-line edits and gives migrations no reviewed design.", trap: "wrong-layer" },
    ],
    correct: "C",
    lesson: "Match the mode to the task: direct execution for small, clear edits; plan mode for multi-file or architectural ones.",
  },

  // ───────────── Case A · Mapping settle-core before the migration ─────────────
  {
    id: "as4-ca-1",
    objective: "5.4",
    scenario: 4,
    case: "s4-case-a",
    principle: "isolate-context",
    stem: "The team wants a session like Thursday's to start from what earlier sessions established, such as which class owns posting, instead of deriving it again. Which change does this most reliably?",
    options: [
      { id: "A", text: "Have the agent keep a scratchpad file of key findings in the repository, and read it at session start.", why: "A scratchpad file persists key findings across context boundaries. Any engineer's new session starts from them, and the agent can refer back to them when a long session drifts." },
      { id: "B", text: "Have each engineer continue Tuesday's session with `--resume`, so that its complete history is available.", why: "Resuming suits a context that is still mostly useful. This one is 70% raw output and was already answering with \"typically\" by the afternoon.", trap: "wrong-layer" },
      { id: "C", text: "Run `/compact` at the end of every session, so that a short summary replaces the verbose search output.", why: "`/compact` frees context inside the session where it runs. It hands nothing to a session that another engineer starts on Thursday.", trap: "underbuilt" },
      { id: "D", text: "Fork Tuesday's session with `fork_session` for each engineer, so that each one starts from its analysis.", why: "A fork is for divergent approaches from one baseline. Every branch would inherit the same crowded, drifting context.", trap: "wrong-layer" },
    ],
    correct: "A",
    lesson: "Findings that must outlive a session go in a scratchpad file, not in the session's history.",
  },
  {
    id: "as4-ca-2",
    objective: "2.4",
    scenario: 4,
    case: "s4-case-a",
    principle: "origin-layer",
    stem: "The team wants caller questions to stop missing call sites like those that go through `ledger/index.ts`. Given how the agent uses its tools today, which change is the most effective first step?",
    options: [
      { id: "A", text: "Remove Grep from the agent's tool set, so that caller questions can only go to `find_references`.", why: "Grep is the right tool for about half of all requests. Removing it breaks those to steer the rest.", trap: "changes-behavior" },
      { id: "B", text: "Force `find_references` with `tool_choice` on the first turn of every request the agent receives.", why: "Forces a reference lookup on the half of requests that are string searches. Nothing here needs a guaranteed first call.", trap: "overbuilt" },
      { id: "C", text: "Expand the `find_references` description: what it resolves, what it returns, when it beats Grep.", why: "The agent picks tools from their descriptions, and \"Finds references.\" gives it no reason to prefer this tool. Explaining its capabilities and output stops the agent defaulting to the built-in Grep." },
      { id: "D", text: "Add a classifier before the agent that detects caller questions and enables only `find_references`.", why: "A second component to build and keep accurate, when the description has not yet been written properly.", trap: "overbuilt" },
    ],
    correct: "C",
    lesson: "If the agent prefers Grep to a more capable MCP tool, first make the MCP tool's description say what it can do.",
  },
  {
    id: "as4-ca-3",
    objective: "2.5",
    scenario: 4,
    case: "s4-case-a",
    principle: "cause-not-symptom",
    stem: "An hour into a session, an engineer asks where the settlement cut-off time is enforced. Nobody on the team knows which files are involved. Which way of searching fits this repository and this session best?",
    options: [
      { id: "A", text: "Glob for `**/*cutoff*` and `**/*settle*`, Read every file that matches, and answer from those files.", why: "Glob matches paths. A file's name does not show where a rule is enforced, and reading every match in full spends context the session is short of.", trap: "wrong-layer" },
      { id: "B", text: "Grep for terms such as `cutoff` to find entry points, Read those files, and follow their imports.", why: "Build understanding incrementally: a content search locates where to start, and reading the entry point and its imports shows the flow, at a small context cost." },
      { id: "C", text: "Read the files of each top-level package in turn to build a full picture, and then answer from that.", why: "Reading up front fills what is left of the context with code that has nothing to do with the question.", trap: "overbuilt" },
      { id: "D", text: "Run `grep -rn` through Bash for each word of the question, and answer from the lines that it returns.", why: "Adds a large amount of raw output to the context, and matching lines read out of context don't show which code enforces anything.", trap: "underbuilt" },
    ],
    correct: "B",
    lesson: "In an unfamiliar codebase: Grep to find the entry point, Read to follow the flow. Don't read everything first.",
  },
  {
    id: "as4-ca-4",
    objective: "5.4",
    scenario: 4,
    case: "s4-case-a",
    principle: "isolate-context",
    stem: "The next phase is to find every place that writes to the `ledger_entries` table, which means checking an estimated 150 files. The engineer is 80 minutes into a session and wants to keep designing in it afterwards. How should the agent run this phase?",
    options: [
      { id: "A", text: "Run the searches itself, and use `/compact` each time the context fills up with search output.", why: "Compaction after the fact is reactive: the output still floods the context first, and each compaction can drop specifics established earlier.", trap: "rarer-not-fixed" },
      { id: "B", text: "Run the searches itself, and append every raw Grep result to a scratchpad file as it goes.", why: "The raw results still pass through the main context on their way to the file. A scratchpad is for key findings.", trap: "wrong-layer" },
      { id: "C", text: "Run the searches itself, after moving to a model that has a larger context window.", why: "A larger window fills with the same raw output, only later. The design work still shares it with 150 files of search results.", trap: "wrong-layer" },
      { id: "D", text: "Delegate the search to a subagent, pass it the findings so far, and keep only its summary.", why: "A subagent absorbs the verbose exploration in its own context and returns a summary, so the main session stays free to coordinate and design." },
    ],
    correct: "D",
    lesson: "A verbose search phase goes to a subagent that is given the findings so far; the main session keeps the summary.",
  },

  // ───────────── Case B · The endpoint generator ─────────────
  {
    id: "as4-cb-1",
    objective: "3.5",
    scenario: 4,
    case: "s4-case-b",
    principle: "detect-dont-hide",
    stem: "The team wants mapper defects on the 11 edge rules to be detected automatically and fixed before a human sees the code. Which change to the workflow does this best?",
    options: [
      { id: "A", text: "Write a test suite for the 11 rules before the mapper, and have the agent iterate on the failures.", why: "Test-driven iteration: tests written first state the expected behavior and edge cases, and each failure tells the agent exactly what is still wrong, with no reviewer in the loop." },
      { id: "B", text: "Add an input/output example for each of the 11 rules to SKILL.md, next to the three that are there.", why: "Examples lower the rate of misses, as the first three did for date formats, but they detect nothing: a mapper that still breaks a rule goes to review unnoticed.", trap: "rarer-not-fixed" },
      { id: "C", text: "Have the agent interview the engineer about edge cases before it writes each endpoint's mapper.", why: "The interview pattern surfaces considerations nobody has thought of. These 11 rules are already written down in the wiki.", trap: "wrong-layer" },
      { id: "D", text: "Have reviewers report all of a mapper's failures in one detailed message instead of one at a time.", why: "Fewer rounds, but the failures are still found by a human in review, which is what the team wants to avoid.", trap: "underbuilt" },
    ],
    correct: "A",
    lesson: "Known edge cases become tests written before the code; the agent iterates on the failures.",
  },
  {
    id: "as4-cb-2",
    objective: "1.5",
    scenario: 4,
    case: "s4-case-b",
    principle: "deterministic",
    stem: "The team lead's requirement concerns `npm run db:reset`. Which change meets it while leaving the generator able to run the tests and the linter that it depends on?",
    options: [
      { id: "A", text: "Set `allowed-tools` in the skill's frontmatter to Read, Write and Edit, so that no shell command can run.", why: "Does prevent the reset, and also `npm test` and `npm run lint`, which the generator needs.", trap: "changes-behavior" },
      { id: "B", text: "Add a hook that intercepts Bash calls and blocks any command that runs the reset script, with a message.", why: "A hook that intercepts outgoing tool calls enforces the rule in code on every run and leaves every other Bash command available. The message lets the agent take another route." },
      { id: "C", text: "Move the prohibition to the top of SKILL.md, with examples of the safe commands to use in its place.", why: "A bold instruction is already there and failed twice in 400 runs. A better-placed one lowers the rate; the requirement is that it cannot happen.", trap: "ask-nicely" },
      { id: "D", text: "Add a reviewer subagent that reads each Bash command before it runs and vetoes the destructive ones.", why: "Another model judging each command is still probabilistic, and it adds a call to every command for a rule one pattern match enforces.", trap: "overbuilt" },
    ],
    correct: "B",
    lesson: "When an action must be impossible and the tool must stay, block the action in a hook.",
  },
  {
    id: "as4-cb-3",
    objective: "3.2",
    scenario: 4,
    case: "s4-case-b",
    principle: "isolate-context",
    stem: "Engineers want to keep working in the same session after `/new-endpoint` finishes, without the survey's output crowding the conversation. Which change achieves this with the least manual effort?",
    options: [
      { id: "A", text: "Have engineers run `/compact` as soon as the skill finishes, before they continue with other work.", why: "A manual step on every run, and it compacts the whole conversation after the 48,000 tokens have already entered it.", trap: "rarer-not-fixed" },
      { id: "B", text: "Split the survey into its own skill that engineers run in a second terminal, then paste in a digest.", why: "Keeps the output out, at the price of a hand-written digest on every run that can leave conventions out.", trap: "overbuilt" },
      { id: "C", text: "Add `context: fork` to the skill's frontmatter, so that it runs in an isolated sub-agent context.", why: "`context: fork` runs the skill in an isolated sub-agent context, so its verbose output never enters the main conversation. One line of frontmatter, nothing for engineers to do." },
      { id: "D", text: "Restrict the skill with `allowed-tools` to Grep and Glob, so that the survey reads no file contents.", why: "The survey can no longer see the conventions it exists to match, and the skill can no longer write the files it generates.", trap: "changes-behavior" },
    ],
    correct: "C",
    lesson: "A skill with verbose output gets `context: fork`, so the main conversation receives the result and not the survey.",
  },
  {
    id: "as4-cb-4",
    objective: "3.6",
    scenario: 4,
    case: "s4-case-b",
    principle: "origin-layer",
    stem: "Reviewers reject 40% of the tests that the nightly job writes, for the two reasons they give. Which change is the most proportionate way to bring that share down?",
    options: [
      { id: "A", text: "Add a second `claude -p` step that scores each generated test from 1 to 10 and deletes those below 7.", why: "A second model call that judges without stated criteria, while the generator still has no idea what a valuable test is.", trap: "overbuilt" },
      { id: "B", text: "Add a hook that rejects any generated test file with fewer than three assertions or no real import.", why: "Counts what is easy to count. A test that asserts three times that a mock returns its input passes the hook.", trap: "overbuilt" },
      { id: "C", text: "Run the job on the Message Batches API, and spend the 50% saving on generating twice as many tests.", why: "Batches suit an overnight job, but this doubles the volume at the same 40% rejection rate. Reviewers get more to reject.", trap: "wrong-layer" },
      { id: "D", text: "Describe valuable tests and the available fixtures in CLAUDE.md, and pass the existing tests to the job.", why: "CLAUDE.md is how a CI-invoked run gets testing standards and fixtures, and existing test files in context stop it repeating covered scenarios. Both rejection reasons are addressed at the source." },
    ],
    correct: "D",
    lesson: "Low-value generated tests are a context problem first: state the criteria and fixtures in CLAUDE.md and show the existing tests.",
  },
];
