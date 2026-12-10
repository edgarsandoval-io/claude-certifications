import type { GlossaryEntry } from "../components/terms";

/** Terms introduced by the expansion concepts on day 8 (packaging) and day 15 (least privilege). */
export const GLOSSARY: GlossaryEntry[] = [
  {
    term: "Plugin manifest",
    aliases: ["manifest", "plugin.json"],
    def: "The JSON file at `.claude-plugin/plugin.json` that gives a plugin its name and, optionally, a version, a description and the plugins it depends on. It is the only file that belongs inside `.claude-plugin/`.",
    example: "`{ \"name\": \"review-kit\", \"version\": \"1.4.0\" }`",
    versus: "The marketplace file (`marketplace.json`) is the catalog that lists plugins; the manifest describes one plugin.",
  },
  {
    term: "Plugin dependencies",
    aliases: ["dependencies"],
    def: "A list in the plugin manifest naming other plugins this one needs, for example one whose MCP server it calls. Claude Code installs them along with the plugin.",
    example: "`\"dependencies\": [\"audit-logger\", { \"name\": \"secrets-vault\", \"version\": \"~2.1.0\" }]`",
  },
  {
    term: "Version range",
    aliases: ["version constraint", "~2.1.0"],
    def: "A rule for which versions of a dependency are acceptable, written in semantic-version syntax. Users get updates inside the range and never a release outside it.",
    example: "`~2.1.0` accepts 2.1.1 and 2.1.5, and refuses 2.2.0 and 3.0.0.",
  },
  {
    term: "CLAUDE_PLUGIN_ROOT",
    aliases: ["${CLAUDE_PLUGIN_ROOT}"],
    def: "A placeholder that resolves to the folder where a plugin is installed. Hook commands and MCP server settings inside a plugin use it to point at the plugin's own files.",
    example: "`\"command\": \"${CLAUDE_PLUGIN_ROOT}/scripts/format.sh\"`",
    versus: "A path such as `./.claude/scripts/format.sh` points into whatever repo the user is in, where the script does not exist.",
  },
  {
    term: "claude plugin validate",
    def: "A command that checks a plugin or marketplace folder before you publish it: the manifest and the frontmatter of every skill, agent and command file.",
    example: "`claude plugin validate --strict ./review-kit` in CI fails the build on a warning.",
  },
  {
    term: "Bash sandbox",
    aliases: ["sandboxing", "/sandbox"],
    def: "A boundary in Claude Code that the operating system enforces around shell commands and the processes they start. You set which files they can write and which network hosts they can reach.",
    example: "With the sandbox on, `sh -c 'curl https://evil.example'` is treated exactly like plain `curl`: the sandbox checks the host, not the spelling. With a strict allowlist, both are refused.",
    versus: "A permission rule is checked against the command text before it runs. The sandbox limits the running process, whatever the command was called. It covers shell commands only, not `Read`, `WebFetch` or MCP servers.",
  },
  {
    term: "Network allowlist",
    aliases: ["allowedDomains", "network.allowedDomains"],
    def: "The list of hosts a sandboxed command may connect to. The list starts empty. A connection to a host that is not on it waits for a decision: you are prompted in Manual mode, it is refused in `dontAsk`, and with `strictAllowlist` on it is refused in every mode.",
    example: "Allow only the package registry, and a command cannot post data to any other host.",
  },
  {
    term: "Credential masking",
    aliases: ["sandbox.credentials", "mask"],
    def: "A sandbox setting that hides a secret from commands. The command sees a placeholder; a proxy outside the sandbox puts the real value into requests, and only for hosts you allow.",
    example: "A script can call the GitHub API with a masked token, yet printing the variable shows only the placeholder.",
    versus: "A `deny` entry removes the secret altogether: the variable is unset and the file cannot be read.",
  },
  {
    term: "Defense in depth",
    aliases: ["defense-in-depth", "layered enforcement"],
    def: "Several independent controls stacked so that when one misses, another still holds. No single layer is trusted to catch everything.",
    example: "A deny rule misses `/bin/rm`; the sandbox still stops the write outside the project.",
  },
];
