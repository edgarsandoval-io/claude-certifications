import type { Question } from "../../types";

/**
 * The 12 official sample questions from the CCAR-F Exam Guide v1.2, section 9 (unchanged from v1.1).
 * Stems, options and keys are the guide's own; each `why` is taken from the guide's rationale.
 * Tags (objective, principle, trap, lesson) are ours.
 */
export const official: Question[] = [
  // ───────────── Scenario 1 · Customer Support Resolution Agent ─────────────
  {
    id: "aoff-01",
    objective: "1.4",
    principle: "deterministic",
    scenario: 1,
    stem: "Production data shows that in 12% of cases, your agent skips `get_customer` entirely and calls `lookup_order` using only the customer's stated name, occasionally leading to misidentified accounts and incorrect refunds. What change would most effectively address this reliability issue?",
    options: [
      { id: "A", text: "Add a programmatic prerequisite that blocks `lookup_order` and `process_refund` calls until `get_customer` has returned a verified customer ID.", why: "When a specific tool sequence is required for critical business logic, programmatic enforcement provides deterministic guarantees that prompt-based approaches cannot." },
      { id: "B", text: "Enhance the system prompt to state that customer verification via `get_customer` is mandatory before any order operations.", why: "Relies on probabilistic LLM compliance, which is insufficient when errors have financial consequences.", trap: "ask-nicely" },
      { id: "C", text: "Add few-shot examples showing the agent always calling `get_customer` first, even when customers volunteer order details.", why: "Relies on probabilistic LLM compliance, which is insufficient when errors have financial consequences.", trap: "ask-nicely" },
      { id: "D", text: "Implement a routing classifier that analyzes each request and enables only the subset of tools appropriate for that request type.", why: "Addresses tool availability rather than tool ordering, which is not the actual problem.", trap: "wrong-layer" },
    ],
    correct: "A",
    lesson: "A required tool sequence with financial consequences is enforced in code; prompts and examples only make compliance probable.",
  },
  {
    id: "aoff-02",
    objective: "2.1",
    principle: "origin-layer",
    scenario: 1,
    stem: "Production logs show the agent frequently calls `get_customer` when users ask about orders (e.g., \"check my order #12345\"), instead of calling `lookup_order`. Both tools have minimal descriptions (\"Retrieves customer information\" / \"Retrieves order details\") and accept similar identifier formats. What's the most effective first step to improve tool selection reliability?",
    options: [
      { id: "A", text: "Add few-shot examples to the system prompt demonstrating correct tool selection patterns, with 5-8 examples showing order-related queries routing to `lookup_order`.", why: "Few-shot examples add token overhead without fixing the underlying issue.", trap: "wrong-layer" },
      { id: "B", text: "Expand each tool's description to include input formats it handles, example queries, edge cases, and boundaries explaining when to use it versus similar tools.", why: "Tool descriptions are the primary mechanism LLMs use for tool selection; with minimal descriptions, models lack the context to differentiate similar tools. This addresses that root cause with a low-effort, high-leverage fix." },
      { id: "C", text: "Implement a routing layer that parses user input before each turn and pre-selects the appropriate tool based on detected keywords and identifier patterns.", why: "A routing layer is over-engineered and bypasses the LLM's natural language understanding.", trap: "overbuilt" },
      { id: "D", text: "Consolidate both tools into a single `lookup_entity` tool that accepts any identifier and internally determines which backend to query.", why: "A valid architectural choice, but it requires more effort than a \"first step\" warrants when the immediate problem is inadequate descriptions.", trap: "overbuilt" },
    ],
    correct: "B",
    lesson: "Tool descriptions are the primary mechanism for tool selection, so fix inadequate descriptions first.",
  },
  {
    id: "aoff-03",
    objective: "5.2",
    principle: "cause-not-symptom",
    scenario: 1,
    stem: "Your agent achieves 55% first-contact resolution, well below the 80% target. Logs show it escalates straightforward cases (standard damage replacements with photo evidence) while attempting to autonomously handle complex situations requiring policy exceptions. What's the most effective way to improve escalation calibration?",
    options: [
      { id: "A", text: "Add explicit escalation criteria to your system prompt with few-shot examples demonstrating when to escalate versus resolve autonomously.", why: "Directly addresses the root cause, unclear decision boundaries. This is the proportionate first response before adding infrastructure." },
      { id: "B", text: "Have the agent self-report a confidence score (1-10) before each response and automatically route requests to humans when confidence falls below a threshold.", why: "LLM self-reported confidence is poorly calibrated: the agent is already incorrectly confident on hard cases.", trap: "plausible-myth" },
      { id: "C", text: "Deploy a separate classifier model trained on historical tickets to predict which requests need escalation before the main agent begins processing.", why: "Over-engineered, requiring labeled data and ML infrastructure when prompt optimization hasn't been tried.", trap: "overbuilt" },
      { id: "D", text: "Implement sentiment analysis to detect customer frustration levels and automatically escalate when negative sentiment exceeds a threshold.", why: "Solves a different problem entirely; sentiment doesn't correlate with case complexity, which is the actual issue.", trap: "wrong-layer" },
    ],
    correct: "A",
    lesson: "Miscalibrated escalation comes from unclear decision boundaries: state explicit criteria with examples before adding infrastructure.",
  },

  // ───────────── Scenario 2 · Code Generation with Claude Code ─────────────
  {
    id: "aoff-04",
    objective: "3.2",
    principle: "origin-layer",
    scenario: 2,
    stem: "You want to create a custom `/review` slash command that runs your team's standard code review checklist. This command should be available to every developer when they clone or pull the repository. Where should you create this command file?",
    options: [
      { id: "A", text: "In the `.claude/commands/` directory in the project repository", why: "Project-scoped custom slash commands are stored in `.claude/commands/` within the repository. They are version-controlled and automatically available to all developers when they clone or pull the repo." },
      { id: "B", text: "In `~/.claude/commands/` in each developer's home directory", why: "`~/.claude/commands/` is for personal commands that aren't shared via version control.", trap: "wrong-layer" },
      { id: "C", text: "In the `CLAUDE.md` file at the project root", why: "`CLAUDE.md` is for project instructions and context, not command definitions.", trap: "wrong-layer" },
      { id: "D", text: "In a `.claude/config.json` file with a `commands` array", why: "Describes a configuration mechanism that doesn't exist in Claude Code.", trap: "plausible-myth" },
    ],
    correct: "A",
    lesson: "Commands the whole team should get on clone live in the repository's `.claude/commands/`; `~/.claude/commands/` is personal.",
  },
  {
    id: "aoff-05",
    objective: "3.4",
    principle: "measure-first",
    scenario: 2,
    stem: "You've been assigned to restructure the team's monolithic application into microservices. This will involve changes across dozens of files and requires decisions about service boundaries and module dependencies. Which approach should you take?",
    options: [
      { id: "A", text: "Enter plan mode to explore the codebase, understand dependencies, and design an implementation approach before making changes.", why: "Plan mode is designed for complex tasks involving large-scale changes, multiple valid approaches, and architectural decisions. It enables safe codebase exploration and design before committing to changes." },
      { id: "B", text: "Start with direct execution and make changes incrementally, letting the implementation reveal the natural service boundaries.", why: "Risks costly rework when dependencies are discovered late.", trap: "underbuilt" },
      { id: "C", text: "Use direct execution with comprehensive upfront instructions detailing exactly how each service should be structured.", why: "Assumes you already know the right structure without exploring the code.", trap: "underbuilt" },
      { id: "D", text: "Begin in direct execution mode and only switch to plan mode if you encounter unexpected complexity during implementation.", why: "Ignores that the complexity is already stated in the requirements, not something that might emerge later.", trap: "underbuilt" },
    ],
    correct: "A",
    lesson: "Large-scale changes with architectural decisions and several valid approaches call for plan mode before any edits.",
  },
  {
    id: "aoff-06",
    objective: "3.3",
    principle: "deterministic",
    scenario: 2,
    stem: "Your codebase has distinct areas with different coding conventions: React components use functional style with hooks, API handlers use async/await with specific error handling, and database models follow a repository pattern. Test files are spread throughout the codebase alongside the code they test (e.g., `Button.test.tsx` next to `Button.tsx`), and you want all tests to follow the same conventions regardless of location. What's the most maintainable way to ensure Claude automatically applies the correct conventions when generating code?",
    options: [
      { id: "A", text: "Create rule files in `.claude/rules/` with YAML frontmatter specifying glob patterns to conditionally apply conventions based on file paths", why: "`.claude/rules/` with glob patterns (e.g., `**/*.test.tsx`) applies conventions automatically based on file paths regardless of directory location, which is essential for test files spread throughout the codebase." },
      { id: "B", text: "Consolidate all conventions in the root `CLAUDE.md` file under headers for each area, relying on Claude to infer which section applies", why: "Relies on inference rather than explicit matching, making it unreliable.", trap: "ask-nicely" },
      { id: "C", text: "Create skills in `.claude/skills/` for each code type that include the relevant conventions in their `SKILL.md` files", why: "Requires manual skill invocation or relies on Claude choosing to load them, contradicting the need for deterministic \"automatic\" application based on file paths.", trap: "ask-nicely" },
      { id: "D", text: "Place a separate `CLAUDE.md` file in each subdirectory containing that area's specific conventions", why: "Can't easily handle files spread across many directories, since `CLAUDE.md` files are directory-bound.", trap: "underbuilt" },
    ],
    correct: "A",
    lesson: "Conventions that follow a file type across directories belong in `.claude/rules/` with glob patterns; `CLAUDE.md` files are directory-bound.",
  },

  // ───────────── Scenario 3 · Multi-Agent Research System ─────────────
  {
    id: "aoff-07",
    objective: "1.2",
    principle: "origin-layer",
    scenario: 3,
    stem: "After running the system on the topic \"impact of AI on creative industries,\" you observe that each subagent completes successfully: the web search agent finds relevant articles, the document analysis agent summarizes papers correctly, and the synthesis agent produces coherent output. However, the final reports cover only visual arts, completely missing music, writing, and film production. When you examine the coordinator's logs, you see it decomposed the topic into three subtasks: \"AI in digital art creation,\" \"AI in graphic design,\" and \"AI in photography.\" What is the most likely root cause?",
    options: [
      { id: "A", text: "The synthesis agent lacks instructions for identifying coverage gaps in the findings it receives from other agents.", why: "Incorrectly blames a downstream agent that is working correctly within its assigned scope.", trap: "wrong-layer" },
      { id: "B", text: "The coordinator agent's task decomposition is too narrow, resulting in subagent assignments that don't cover all relevant domains of the topic.", why: "The coordinator's logs reveal the root cause directly: it decomposed \"creative industries\" into only visual arts subtasks, omitting music, writing, and film. The subagents executed their assigned tasks correctly; the problem is what they were assigned." },
      { id: "C", text: "The web search agent's queries are not comprehensive enough and need to be expanded to cover more creative industry sectors.", why: "Incorrectly blames a downstream agent that is working correctly within its assigned scope.", trap: "wrong-layer" },
      { id: "D", text: "The document analysis agent is filtering out sources related to non-visual creative industries due to overly restrictive relevance criteria.", why: "Incorrectly blames a downstream agent that is working correctly within its assigned scope.", trap: "wrong-layer" },
    ],
    correct: "B",
    lesson: "When every subagent did its assigned task correctly and coverage is still missing, the fault is in what the coordinator assigned.",
  },
  {
    id: "aoff-08",
    objective: "5.3",
    principle: "detect-dont-hide",
    scenario: 3,
    stem: "The web search subagent times out while researching a complex topic. You need to design how this failure information flows back to the coordinator agent. Which error propagation approach best enables intelligent recovery?",
    options: [
      { id: "A", text: "Return structured error context to the coordinator including the failure type, the attempted query, any partial results, and potential alternative approaches.", why: "Gives the coordinator the information it needs to make intelligent recovery decisions: whether to retry with a modified query, try an alternative approach, or proceed with partial results." },
      { id: "B", text: "Implement automatic retry logic with exponential backoff within the subagent, returning a generic \"search unavailable\" status only after all retries are exhausted.", why: "The generic status hides valuable context from the coordinator, preventing informed decisions.", trap: "underbuilt" },
      { id: "C", text: "Catch the timeout within the subagent and return an empty result set marked as successful.", why: "Suppresses the error by marking failure as success, which prevents any recovery and risks incomplete research outputs.", trap: "underbuilt" },
      { id: "D", text: "Propagate the timeout exception directly to a top-level handler that terminates the entire research workflow.", why: "Terminates the entire workflow unnecessarily when recovery strategies could succeed.", trap: "wrong-error-class" },
    ],
    correct: "A",
    lesson: "Send the coordinator structured error context; neither hide the failure nor terminate the whole workflow.",
  },
  {
    id: "aoff-09",
    objective: "2.3",
    principle: "least-surface",
    scenario: 3,
    stem: "During testing, you observe that the synthesis agent frequently needs to verify specific claims while combining findings. Currently, when verification is needed, the synthesis agent returns control to the coordinator, which invokes the web search agent, then re-invokes synthesis with results. This adds 2-3 round trips per task and increases latency by 40%. Your evaluation shows that 85% of these verifications are simple fact-checks (dates, names, statistics) while 15% require deeper investigation. What's the most effective approach to reduce overhead while maintaining system reliability?",
    options: [
      { id: "A", text: "Give the synthesis agent a scoped `verify_fact` tool for simple lookups, while complex verifications continue delegating to the web search agent through the coordinator.", why: "Applies the principle of least privilege: the synthesis agent gets only what it needs for the 85% common case (simple fact verification), and the existing coordination pattern is preserved for complex cases." },
      { id: "B", text: "Have the synthesis agent accumulate all verification needs and return them as a batch to the coordinator at the end of its pass, which then sends them all to the web search agent at once.", why: "Batching creates blocking dependencies, since synthesis steps may depend on earlier verified facts.", trap: "underbuilt" },
      { id: "C", text: "Give the synthesis agent access to all web search tools so it can handle any verification need directly without round-trips through the coordinator.", why: "Over-provisions the synthesis agent, violating separation of concerns.", trap: "wider-surface" },
      { id: "D", text: "Have the web search agent proactively cache extra context around each source during initial research, anticipating what the synthesis agent might need to verify.", why: "Relies on speculative caching that cannot reliably predict what the synthesis agent will need to verify.", trap: "overbuilt" },
    ],
    correct: "A",
    lesson: "Give an agent a narrowly scoped tool for its common case and keep the coordinator path for the complex cases.",
  },

  // ───────────── Scenario 5 · Claude Code for Continuous Integration ─────────────
  {
    id: "aoff-10",
    objective: "3.6",
    principle: "origin-layer",
    scenario: 5,
    stem: "Your pipeline script runs `claude \"Analyze this pull request for security issues\"` but the job hangs indefinitely. Logs indicate Claude Code is waiting for interactive input. What's the correct approach to run Claude Code in an automated pipeline?",
    options: [
      { id: "A", text: "Add the `-p` flag: `claude -p \"Analyze this pull request for security issues\"`", why: "The `-p` (or `--print`) flag is the documented way to run Claude Code in non-interactive mode. It processes the prompt, outputs the result to stdout, and exits without waiting for user input." },
      { id: "B", text: "Set the environment variable `CLAUDE_HEADLESS=true` before running the command", why: "References a non-existent feature: there is no `CLAUDE_HEADLESS` environment variable.", trap: "plausible-myth" },
      { id: "C", text: "Redirect stdin from `/dev/null`: `claude \"Analyze this pull request for security issues\" < /dev/null`", why: "A Unix workaround that doesn't properly address Claude Code's command syntax.", trap: "wrong-layer" },
      { id: "D", text: "Add the `--batch` flag: `claude --batch \"Analyze this pull request for security issues\"`", why: "References a non-existent feature: there is no `--batch` flag.", trap: "plausible-myth" },
    ],
    correct: "A",
    lesson: "`-p` / `--print` is the documented non-interactive mode: process the prompt, print to stdout, exit.",
  },
  {
    id: "aoff-11",
    objective: "4.5",
    principle: "preserve-behavior",
    scenario: 5,
    stem: "Your team wants to reduce API costs for automated analysis. Currently, real-time Claude calls power two workflows: (1) a blocking pre-merge check that must complete before developers can merge, and (2) a technical debt report generated overnight for review the next morning. Your manager proposes switching both to the Message Batches API for its 50% cost savings. How should you evaluate this proposal?",
    options: [
      { id: "A", text: "Use batch processing for the technical debt reports only; keep real-time calls for pre-merge checks.", why: "The Message Batches API has processing times up to 24 hours with no guaranteed latency SLA. That makes it unsuitable for blocking pre-merge checks where developers wait, but ideal for overnight jobs like technical debt reports." },
      { id: "B", text: "Switch both workflows to batch processing with status polling to check for completion.", why: "Relying on \"often faster\" completion isn't acceptable for blocking workflows.", trap: "underbuilt" },
      { id: "C", text: "Keep real-time calls for both workflows to avoid batch result ordering issues.", why: "Reflects a misconception: batch results can be correlated using `custom_id` fields.", trap: "plausible-myth" },
      { id: "D", text: "Switch both to batch processing with a timeout fallback to real-time if batches take too long.", why: "Adds unnecessary complexity when the simpler solution is matching each API to its appropriate use case.", trap: "overbuilt" },
    ],
    correct: "A",
    lesson: "Match each API to its use case: batch for latency-tolerant work, real-time for anything that blocks a person.",
  },
  {
    id: "aoff-12",
    objective: "4.6",
    principle: "isolate-context",
    scenario: 5,
    stem: "A pull request modifies 14 files across the stock tracking module. Your single-pass review analyzing all files together produces inconsistent results: detailed feedback for some files but superficial comments for others, obvious bugs missed, and contradictory feedback—flagging a pattern as problematic in one file while approving identical code elsewhere in the same PR. How should you restructure the review?",
    options: [
      { id: "A", text: "Split into focused passes: analyze each file individually for local issues, then run a separate integration-focused pass examining cross-file data flow.", why: "Directly addresses the root cause, attention dilution when processing many files at once. File-by-file analysis ensures consistent depth, while a separate integration pass catches cross-file issues." },
      { id: "B", text: "Require developers to split large PRs into smaller submissions of 3-4 files before the automated review runs.", why: "Shifts burden to developers without improving the system.", trap: "wrong-layer" },
      { id: "C", text: "Switch to a higher-tier model with a larger context window to give all 14 files adequate attention in one pass.", why: "Misunderstands that larger context windows don't solve attention quality issues.", trap: "plausible-myth" },
      { id: "D", text: "Run three independent review passes on the full PR and only flag issues that appear in at least two of the three runs.", why: "Would actually suppress detection of real bugs by requiring consensus on issues that may only be caught intermittently.", trap: "rarer-not-fixed" },
    ],
    correct: "A",
    lesson: "Attention dilution is fixed with focused per-file passes plus a separate cross-file integration pass, not a bigger context window.",
  },
];
