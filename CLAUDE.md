# CLAUDE.md

Guidance for working in the **Buy Risk** codebase.

## Project purpose

Buy Risk is an **investing-education website**. Its thesis is in the name:
expected return is compensation for bearing risk that cannot be diversified
away (idiosyncratic, company-specific risk earns no premium). The site
teaches the core, evidence-based ideas of investing — risk and return,
compounding, diversification, fees, and inflation — in **plain language**,
paired with **interactive tools** that let readers manipulate the variables
themselves.

Audience: curious beginners, not finance professionals. Tone is
academic-but-friendly: precise and evidence-based, but jargon is always
defined before it's used. All content is **educational only and never
personalized financial advice** — keep that framing intact.

## Tech stack

- **[Astro](https://astro.build) 5** — static site, file-based routing, islands
  architecture. Ships zero JS by default.
- **TypeScript** in `strict` mode (extends `astro/tsconfigs/strict`).
- **React 19** via `@astrojs/react` — only for interactive components
  ("islands"), hydrated explicitly (e.g. `client:load`).
- **Markdown** blog via Astro **content collections** (`astro:content`), with
  frontmatter validated by **Zod**.
- **Shiki** for code highlighting (dual light/dark themes).
- Plain **CSS** with custom properties — no CSS framework. No component library.

## Project structure

```
src/
  components/      Reusable UI. .astro = static; .tsx = React island.
  content/blog/    Markdown blog posts (one file per post).
  content.config.ts  Blog collection schema (Zod).
  layouts/         BaseLayout (shell) and BlogPost (article layout).
  pages/           File-based routes.
    index.astro      Homepage
    about.astro      About page
    blog/            Blog index + [...slug].astro dynamic post route
    tools/           Interactive simulators
  styles/global.css  Design system: tokens, theming, base elements, utilities.
public/            Static assets served as-is (favicon, etc.).
```

## Commands

```bash
npm run dev      # start dev server (http://localhost:4321)
npm run verify   # 777 math checks, 11 suites, ~7s — CI runs this before the build
npm run build    # astro check (typecheck) + production build to dist/
npm run preview  # serve the production build locally
```

`npm run build` runs `astro check` first, so a type error fails the build.

## Verification — add a check when you add math

`scripts/verify.mjs` runs every suite under `scripts/verify/suites/`. CI runs it
*before* `npm run build`, so a wrong number stops the deploy. This matters more
here than types do: a sign error, a stale constant or a prose figure that no
longer matches its dataset builds perfectly, renders perfectly, and is wrong.

**The rule: a check must know its answer independently of the code it checks.**
A closed form, a case worked out by hand, a figure the source published, an
invariant that holds whatever the implementation does, or a second
implementation of the same model that has to agree with the first. A check that
re-runs the engine's own steps and compares proves only that the engine is
deterministic.

- `scripts/verify/harness.mjs` — the assertions (`near`, `rel`, `every`,
  `finite`, …). No dependencies. `t.every`'s predicate gets `(value, index)`
  only, never the array.
- `scripts/verify/load.mjs` — bundles `src/lib/*.ts` and `src/data/generated/*.ts`
  through esbuild so Node can import them. `lib("portfolio")`, `data("fees")`.
- Component math is verified **in place**: export the pure function from the
  `.tsx` and check it. Do not extract math into a new lib just to test it —
  that risks changing behavior for no gain. (The one exception was
  `RothLab.employerMatch`, extracted because the extraction carried a bug fix.)
- **Prose numbers are the most common failure class.** Any figure typed into a
  sentence that a dataset also knows belongs in `suites/copy.mjs`. The pin fails
  when the data moves and the sentence does not — and equally when the sentence
  is reworded, which is the point.
- When a check fails, suspect the check first: of the failures written during
  the suite's first build, all but two were wrong expectations, not site bugs.
  Prove the site is wrong before changing the site.

### `/verified`, the public page

`src/pages/verified.astro` is built from two halves that cannot drift apart:
`.verify-report.json` (written by the run `npm run build` chains, gitignored so a
stale one cannot outlive its suite) and `src/data/verification.ts` (hand-written:
what each suite knows that the code does not). **Adding a suite means adding its
note**, keyed by the suite's registered name — the page throws at build time if a
suite ran undescribed or a note names a suite that did not run, because a page
advertising a check nobody wrote is worse than no page.

## Conventions

### Components

- Prefer `.astro` components — they render to zero client JS. Reach for a React
  `.tsx` island **only** when you need client-side interactivity (state, event
  handlers, live charts).
- Hydrate islands with the narrowest directive that works: `client:visible` or
  `client:idle` over `client:load` when the component is below the fold.
- Interactive-tool React components live in `src/components/` and are used from
  pages under `src/pages/tools/`.

### Styling & theming

- The design system lives in `src/styles/global.css`, imported once by
  `BaseLayout`. Use the CSS custom properties (`--color-*`, `--space-*`,
  `--step-*`, `--font-*`) instead of hard-coded values so both themes and the
  fluid type scale keep working.
- Theming is driven by a `data-theme="light|dark"` attribute on `<html>`.
  **Dark is the default**: `BaseLayout` renders `<html data-theme="dark">`, so
  the theme is correct before first paint and without JS. An inline script then
  applies a stored choice (`localStorage["buy-risk-theme"]`) if the reader has
  used the toggle. `prefers-color-scheme` is deliberately NOT consulted — most
  systems report light, which would defeat the intended default. The toggle lives in `ThemeToggle.astro`.
  Never hard-code colors that won't adapt — always go through the tokens.
- Component-scoped styles use Astro `<style>` blocks. For markup rendered by a
  React island, use `<style is:global>` on the host page (see `tools/index.astro`).

### Blog posts

- Add a post by creating `src/content/blog/<slug>.md`. The filename becomes the
  URL slug (`/blog/<slug>/`).
- Frontmatter must satisfy the schema in `src/content.config.ts`: `title`,
  `description`, `pubDate` are required; `author`, `tags`, `updatedDate`,
  `draft` are optional. Set `draft: true` to keep a post out of listings and
  the build.

### Content voice

- Plain language first; define terms before using them.
- Favor the durable, well-supported findings of finance over hot takes.
- Preserve the educational-only, not-financial-advice framing site-wide.

### TypeScript & git

- Keep the codebase type-clean: run `npm run build` (or `npx astro check`)
  before committing.
- Commits are small and logical, present-tense summary line, with a Claude
  co-author trailer.

## Two machines — assume the repo moved without you

**Colin works on two computers** (desktop `Colin-desktop` and laptop `Colin`),
both mounting the T7 Shield as `E:`. GitHub is the only thing that syncs
between them, and only for this repo. A session that assumes the working copy
is where it left it will clobber or duplicate work. Full machine details and
the drive's gotchas: `E:\Finance\WORKSTATIONS.md` (outside the repo).

**Standing duties for every session — Claude does these unprompted:**

1. **On waking up after a gap.** If it has been more than a day or two since
   the last session, or you cannot tell, check sync BEFORE touching a file.
   Work committed on the other machine will not be in the working copy.
2. **When a session winds down**, and whenever a work session produced
   commits, remind Colin to push. Do not let a session end with unpushed
   commits.
3. **If `git log -1` is more than a week old**, say so and offer the sync
   block, even if the tree is clean. A week-old local `main` usually means the
   other machine is ahead.

**Give the commands, don't run them.** Colin's preference: he pastes git
push/pull into his Anaconda Prompt himself rather than having a session run
them. So *offer a complete, paste-ready block* — always starting with the
`cd` line, then a check, then the action. Never a bare `git push`. Claude may
still run read-only git commands (`fetch`, `status`, `log`, `diff`) to answer
a question.

The Anaconda Prompt is `cmd`-based, so the directory line uses `cd /d`. In
PowerShell, drop the `/d`.

**Sync check — start of session, or after any gap:**

```
cd /d E:\Finance\BuyRisk
git fetch origin
git status -sb
git log --oneline -3
```

`## main...origin/main` with nothing after it means synced. `[behind N]`
means the other machine pushed; pull before working:

```
cd /d E:\Finance\BuyRisk
git pull --ff-only origin main
```

**Push — end of session, or before switching machines:**

```
cd /d E:\Finance\BuyRisk
git status -sb
git add -A
git commit -m "Present-tense summary" -m "Co-Authored-By: Claude <noreply@anthropic.com>"
git push origin main
```

If the pull is not fast-forward, both machines have commits. Stop and sort it
out deliberately rather than merging blind.

Two more cross-machine notes: **the licensed data library never syncs** (it
lives only on the T7 at `E:\Finance\data\sources`), which is why generated
outputs under `src/data/generated/` are committed. And **Claude's memory is
per-machine** (`C:\Users\<user>\.claude\`), so anything durable belongs in
this file or in `WORKSTATIONS.md`, not in memory alone.

## Data and storage

**This repo is public, and so is the site it builds.** Anything committed is visible
to anyone, permanently.

- **CRSP/WRDS aggregates are allowed** here and on BuyRisk.org (Colin, 2026-12-29):
  counts, shares, curves and figures, such as `src/data/generated/crsp-diversification.ts`
  and `crsp-superstock.ts`. `data/sources/crsp/.gitignore` admits only the README, the
  pull manifests and those aggregate outputs.
- **Raw pulls and security-level rows never enter the repo.** They stay in the local
  licensed data library, which never syncs.

Standard: global `~/.claude/CLAUDE.md`, *Data and storage standards*. Policy questions and changes go through the governance chat in `C:\USB drive backup` on the desktop.
