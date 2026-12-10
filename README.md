# Kōan

A local study app for two Claude certification exams:

| Path | Exam | Plan |
|---|---|---|
| **Developer** | Claude Certified Developer – Foundations (CCDV-F, guide v1.1) | 17 study days, 3 mock-exam days |
| **Architect** | Claude Certified Architect – Foundations (CCAR-F, guide v1.1) | 27 days: study days, 3 checkpoints, 3 mock exams |

About 45 minutes a day. Content is in English. Labs are real TypeScript programs that call the Claude API.

> **Unofficial.** Kōan is a personal study tool. It is not made, reviewed or endorsed by Anthropic, and it contains no
> questions from the real exams. Its questions are original practice items written against the public exam guides,
> except the Architect path's 12 sample questions, which come from the public CCAR-F exam guide. The Claude
> platform changes quickly: when a fact here disagrees with [the official docs](https://platform.claude.com/docs),
> trust the docs.

## Requirements

- Node.js 26 LTS (`.nvmrc` pins 26.15.0; 22.12 or later also works) and [pnpm](https://pnpm.io/installation) 12.
  With [nvm](https://github.com/nvm-sh/nvm), run `nvm install` in the project folder. pnpm reads `packageManager` in
  `package.json` and switches itself to the pinned version.
- An Anthropic API key, only for the labs. Everything else works without one.

## Getting started

```bash
git clone https://github.com/edgarsandoval-io/claude-certifications.git koan
cd koan
nvm install             # optional: uses the Node version in .nvmrc
pnpm install
cp .env.example .env    # then paste your ANTHROPIC_API_KEY into .env
pnpm dev
```

Open **http://127.0.0.1:5173**. Switch between the Developer and Architect paths from the home page.

Day 1 is the day you first open a path. You can change the start date on the home page.

## Each day

| Block | What you do |
|---|---|
| **Recall** | Spaced-repetition flashcards from earlier days, plus re-tests of questions you missed or guessed. |
| **Learn** | Three or four short concepts, with a figure where a picture teaches. |
| **Reason** | Exam-style scenarios. You pick an answer, say how sure you are, then read why each option is right or wrong. |
| **Lab** | Predict the outcome, run real code against the API, compare. You can edit the code and run your version. |
| **Exit ticket** | New scenarios that check today's objectives. |

Checkpoints and mock exams are timed and follow the real exam format (70 questions in 120 minutes for a full mock).

Open the app with `?explore` to try anything without saving progress.

## Costs and your API key

- Most labs cost a fraction of a cent per run. Each lab shows an estimate before you run it.
- The key is read only by the local server (`server/index.ts`). It never reaches the browser and is never written
  to a progress file.
- Both servers bind to `127.0.0.1`, so nothing is reachable from your network. Labs run your (possibly edited) code
  on your machine with your key: read what you run.

## Your progress

Progress is saved to `data/progress.json` (Developer) and `data/progress-arch.json` (Architect), and mirrored in
the browser's localStorage. The `data/` folder is git-ignored. Copy it somewhere safe to back it up or to move to
another machine.

## Project layout

```
src/content/        typed content: blueprint, plan, days, exam banks, glossary (Developer)
src/content/arch/   the same for the Architect path
src/engine/         spaced repetition, re-tests, mastery per objective, progress store
src/visuals/        figures used in Learn
src/components/     UI blocks (Recall, Reason, Lab, …)
labs/               runnable labs; also from a terminal: pnpm tsx labs/<lab>.ts
server/             local server: saves progress and runs labs (127.0.0.1 only)
```

`pnpm typecheck` checks the content and code. Question ids and option order are stable on purpose: saved progress
refers to them, so don't reorder or renumber questions.

## License

MIT, see [LICENSE](LICENSE). The 12 sample questions in `src/content/arch/banks/official.ts` are reproduced from
Anthropic's public CCAR-F exam guide and are not covered by this license.
