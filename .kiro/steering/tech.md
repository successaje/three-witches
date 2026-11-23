---
inclusion: always
---

# Technology

Prefer these choices over alternatives. If one turns out wrong, record why in `docs/DECISIONS.md` before switching.

## Language and runtime

- TypeScript in strict mode, ESM only, Node 24.
- Witch engines are erasable TypeScript, which Node runs directly (no `enum`, `namespace` or parameter properties). Witch cells have no dependencies.
- pnpm workspaces: `coven` (the skeleton), `apps/tabletop` and `apps/promo`.

## Coven (the skeleton)

- Validate Grimoires with zod. The meta-schema allows only `seats`, `inputs`, `components`, `zones`, `counters` and `actions` at the top level, and rejects anything else.
- Use vitest for tests, and fast-check for every property: the conformance checks, the harness properties, and the trial runner's exploration and shrinking.
- Bundle each witch engine into one ESM file with esbuild, so a Web Worker can load it.
- Run trials in Web Workers in the browser and in `worker_threads` in Node. Both use the same trial code.
- Summon witches and Hecate with `kiro-cli chat --v3 --no-interactive --sandbox --trust-all-tools --trust-workspace`, each in its own cell, exactly as `coven/cell/README.md` describes.

## Web apps

- Use Vite, React 19 and TypeScript.
- Style with CSS Modules and the design tokens in `coven/ui/tokens.css`. Don't use Tailwind or a styled component library. Unstyled accessible primitives (React Aria or Radix) are fine.
- Shared screens and components (clause text, witch badges, readings view, replay strip) live in `coven/ui`, so a new domain only needs its own Grimoire, input generator and screens.
- Use CSS transitions and the View Transitions API for motion. Honour `prefers-reduced-motion`.
- Fonts come from Google Fonts with `display=swap`. The design system lists them.

## Quality

- Use Biome for linting and formatting.
- Use Playwright for end-to-end tests and screenshots at widths 390, 768 and 1280, in both themes.
- The harness properties must pass in CI. The agreement property ("the witches never diverge") is the product's detector. It runs only in the Cauldron, never as a test that blocks a build.

## Hosting

- Serve a static site from S3 and CloudFront, or from Amplify Hosting. It must stay free for judges to use.
- Gallery mode is the default: engines that were summoned ahead of time, with trials running in the visitor's browser.
- Live mode (summoning on the hosted site) is cut (D12). Don't build it unless `docs/IMPLEMENTATION_PLAN.md` brings it back. If it returns, it calls Bedrock from a Lambda function behind an access code, and generated code still runs only in the browser.
- Secrets never go in the repo. Document every variable in `.env.example`.
