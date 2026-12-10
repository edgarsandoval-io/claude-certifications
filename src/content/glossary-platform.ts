import type { GlossaryEntry } from "../components/terms";

/** Terms used on days 7, 8, 16 and 17 that the main glossary does not cover. */
export const GLOSSARY: GlossaryEntry[] = [
  {
    term: "Frontmatter",
    aliases: ["yaml frontmatter"],
    def: "A small block of `key: value` lines at the very top of a markdown file, fenced by `---` lines. Tools read it as settings; the text below it is the content.",
    example: "A `SKILL.md` opens with `name:` and `description:`; a path-scoped rule opens with `paths:`.",
  },
  {
    term: "MDM",
    aliases: ["mdm policy"],
    def: "Mobile device management: the software an IT team uses to push configuration to every company machine. It is one of the ways an organization delivers managed settings.",
    example: "IT pushes a policy to all laptops; no developer can change those settings locally.",
  },
  {
    term: "JSON-RPC",
    def: "A simple message format for calling a function in another program: a JSON request names a method and its parameters, and a JSON response carries the result or an error. MCP messages use it.",
    example: "Request: `{ \"method\": \"…\", \"params\": { … } }` → response: `{ \"result\": { … } }`.",
  },
  {
    term: "MCP client",
    aliases: ["mcp clients"],
    def: "The program that connects to an MCP server and uses what it offers. Claude Code, Claude Desktop, the Agent SDK and the Messages API's MCP connector are all MCP clients.",
    example: "Claude Code connects to a ticketing MCP server and lists its tools.",
    versus: "The **MCP server** offers the tools, resources and prompts; the client consumes them.",
  },
  {
    term: "MCP primitives",
    aliases: ["primitives", "primitive"],
    def: "The three kinds of things an MCP server can offer: **tools** (model-controlled), **resources** (application-controlled) and **prompts** (user-controlled). They differ by who decides to use them.",
    example: "Claude decides to call a tool; the app attaches a resource; the user picks a prompt.",
  },
  {
    term: "Resource server",
    aliases: ["oauth resource server"],
    def: "In OAuth, the service that holds the protected thing and receives access tokens. An MCP server on an HTTP transport plays this role: it must validate that each token was issued for it.",
    example: "A remote ticketing MCP server rejects a token that was issued for a different service.",
    versus: "The **authorization server** issues the tokens; the resource server checks them.",
  },
  {
    term: "Protected Resource Metadata",
    def: "The document through which an MCP server points clients to its authorization server, so a client knows where to obtain a token.",
    example: "A client reads the server's metadata, then goes to the authorization server it names.",
  },
];
