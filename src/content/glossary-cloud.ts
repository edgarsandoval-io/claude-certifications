import type { GlossaryEntry } from "../components/terms";

/** Terms for day 7's "same model behind a different door": first-party API vs cloud platforms. */
export const GLOSSARY: GlossaryEntry[] = [
  {
    term: "First-party API",
    aliases: ["first-party", "first-party claude api", "claude api"],
    def: "The Claude API that Anthropic itself runs. You sign up with Anthropic, authenticate with an Anthropic API key, and get the full feature set.",
    example: "`new Anthropic()` reading `ANTHROPIC_API_KEY`, with `model: \"claude-opus-5-5\"`.",
    versus: "A **cloud platform** serves the same models through a cloud provider's account, credentials and feature list.",
  },
  {
    term: "Cloud platform",
    aliases: ["cloud platforms", "cloud-platform deployment", "cloud-platform deployments"],
    def: "A cloud provider's service that offers Claude models inside your cloud account: Amazon Bedrock, Google Cloud Vertex AI, Microsoft Foundry. Access, billing, model names and available features follow that platform.",
    example: "A company that buys everything through AWS calls Claude on Amazon Bedrock.",
    versus: "The **first-party API** is Anthropic's own service, with an Anthropic API key.",
  },
  {
    term: "Amazon Bedrock",
    aliases: ["bedrock"],
    def: "AWS's service for calling Claude. You authenticate with AWS credentials and IAM permissions, and model IDs carry an `anthropic.` prefix. It offers a subset of features: no Files API and no Message Batches, for example.",
    example: "`model: \"anthropic.claude-opus-5-5\"`",
    versus: "Not the same as Claude Platform on AWS, which Anthropic operates and which matches the first-party feature set.",
  },
  {
    term: "Vertex AI",
    aliases: ["google cloud vertex ai", "vertex", "claude models on google cloud"],
    def: "Google Cloud's service for calling Claude. You authenticate with Google Cloud credentials and an IAM role. It offers a subset of features: no Files API and no Message Batches, for example.",
    example: "Current models keep their name (`claude-opus-5-5`); older dated ones use an `@`: `claude-haiku-4-5@20251001`.",
    versus: "The docs now call this **Claude Models on Google Cloud (Google managed)**. The *Anthropic managed* offering on Google Cloud is different: Anthropic operates it and it follows the first-party feature set.",
  },
  {
    term: "Microsoft Foundry",
    aliases: ["foundry"],
    def: "Microsoft Azure's service for calling Claude. You authenticate with an Azure API key or a Microsoft Entra ID token, and the `model` value is the name of your deployment. Some features depend on how the deployment is hosted.",
    example: "A deployment named `support-prod` is called with `model: \"support-prod\"`.",
  },
  {
    term: "IAM",
    aliases: ["iam permissions", "iam role"],
    def: "Identity and Access Management: a cloud provider's system for deciding which user or service may do what. On a cloud platform, IAM decides who may call Claude.",
    example: "A service's role is granted permission to call one specific Claude model.",
    versus: "On the first-party API, an Anthropic **API key** plays that part.",
  },
  {
    term: "Deployment",
    aliases: ["deployment name"],
    def: "On Microsoft Foundry, a named instance of a model that you create in your Azure resource. Requests pass the deployment name in `model`. By default it equals the model ID, but it can be any name you chose.",
    example: "`claude-sonnet-5-5` deployed as `support-prod` → send `model: \"support-prod\"`.",
  },
];
