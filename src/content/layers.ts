/**
 * Which layer a concept belongs to. Courses mix these freely; the exam punishes it — an answer can
 * be right in idea and still propose a mechanism from the wrong layer (a hook where only the
 * Messages API is in play). Every concept carries one or more of these labels.
 */
export type LayerId = "general" | "messages-api" | "agent-sdk" | "claude-code";

export const LAYERS: Record<LayerId, { name: string; hint: string }> = {
  general: { name: "General", hint: "A pattern or idea. True whichever product you build with." },
  "messages-api": { name: "Messages API", hint: "Something that travels in the HTTP request or response." },
  "agent-sdk": { name: "Agent SDK", hint: "Something the Agent SDK's ready-made loop does for you. Not part of the raw API." },
  "claude-code": { name: "Claude Code", hint: "A Claude Code feature: its files, settings and commands." },
};
