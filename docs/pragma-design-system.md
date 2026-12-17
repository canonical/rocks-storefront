# Pragma design system in rocks-storefront

This app is a **POC for adopting Canonical's [Pragma](https://github.com/canonical/pragma) design system** in SvelteKit.

## Build policy (follow this order)

When building any UI, go down this list and stop at the first that applies:

1. **Use a Pragma component if one exists — global tier first.** Prefer the global Svelte packages (`@canonical/svelte-ds-global`, `@canonical/svelte-ds-global-form`); fall back to `@canonical/svelte-ds-app-launchpad` only when there's no global equivalent. Use global components directly; wrap only Launchpad components (e.g. `ui/Table`, `ui/SidePanel`), since those are a temporary bridge we expect to swap.
2. **No component → build our own, styled with GENERIC Pragma tokens** from `@canonical/styles` (`--color-*`, `--space-*`, `--dimension-*`, `--typography-*`).
3. **No suitable generic token → STOP and flag it.** Do not hardcode a value and do not reach for a launchpad token. Raise it so we add a **project-defined token** (see below).
4. **Never author `--lp-*` (launchpad) tokens in our own styles.** Enforced in CI by the `check:tokens` script.

### The one nuance

The launchpad *components* we reuse in step 1 are themselves built on `--lp-*` internally, so using them still puts `--lp-*` *values* into the rendered UI. That's fine — the rule is about **what we author**: our own CSS never references `--lp-*`. (Trade-off: launchpad components and our generic-token components may not visually match until launchpad components are replaced.)

### Project-defined tokens

When step 3 fires (a value with no generic token), we add a project token rather than a literal or an `--lp-*` token:

- Name it in the **generic style** (e.g. `--app-content-max-width`), not `--lp-*`.
- Define it once in `:root` in [`src/app.css`](../src/app.css).
- **Flag it to the team and get approval before adding it** (no silent magic numbers).

For example, `--app-content-max-width` (`72rem`) exists because Pragma has no container-width token.

## Component style conventions

Applies to reusable components under `src/lib/components` — not route `+page.svelte` / `+layout.svelte` files, which may keep small page-scoped `<style>` blocks.

- **Styles live in a co-located `styles.css`**, imported by the component — not in a Svelte `<style>` block. Enforced in CI by the `check:styles` script.
- **The root element carries `ds <name>`** (e.g. `class="ds tabs"`), and the stylesheet scopes every rule under `.ds.<name>` (e.g. `.ds.tabs { … }`). This namespaces our styles and mirrors how Pragma's own components are structured.
- A style-less passthrough component (one that just forwards an element, e.g. `ImageWithFallback` around an `<img>`) needs neither.

## The two token systems

Pragma exposes two **non-interchangeable** token vocabularies:

| | Package | Prefix | We author with it? |
| --- | --- | --- | --- |
| **Generic (upstream)** | `@canonical/design-tokens` via `@canonical/styles` | `--color-*`, `--space-*`, `--dimension-*`, `--typography-*` | **Yes — always** |
| **Launchpad (app-specific)** | `@canonical/launchpad-design-tokens` | `--lp-*` | **No** (only reached indirectly, inside launchpad components) |

They're disconnected: `--lp-*` tokens are their own raw literals and reference the generic set 0 times. Generic colours theme automatically via native `light-dark()`. Generic typography has no `font:` shorthand — it's decomposed into sub-tokens, so heading/body rules set the five individually (`-font-family`, `-font-size`, `-font-weight`, `-letter-spacing`, `-line-height`), e.g. `--typography-heading-1-font-size`.

## Global tier vs launchpad components

Pragma now publishes global Svelte packages (`svelte-ds-global`, `svelte-ds-global-form`, `svelte-ds-app`), but they cover only part of what we need (e.g. no Table, SidePanel, Tooltip, Chip or DateTime yet). Launchpad and our own components are **temporary**: move each to the global tier as soon as an equivalent exists.

| Base component | Source |
| --- | --- |
| Checkbox (home page categories) | Global — `CheckboxInput` from `@canonical/svelte-ds-global-form` |
| Select (channel filters and command builder) | Global — `SelectInput` from `@canonical/svelte-ds-global-form` |
| Button (action buttons) | Global — `Button` from `@canonical/svelte-ds-global` |
| Everything else Pragma-backed (link-style Buttons, Link, SearchBox, Chip, Tooltip, DateTime, Table, SidePanel) | Launchpad, until migrated |

Global packages ship uncompiled `.svelte` files (built with `svelte-package`) that our Vite build compiles, plus a `styles.css` per component on the generic tokens, in the `ds.components.global` cascade layer. They require `@canonical/styles` on the same version line (currently `0.51`).

## Icons served at `/icons`

Global Pragma components and styles load glyphs from `/icons/<name>.svg` **at runtime** instead of bundling them — e.g. the checkbox checkmark is `mask-image: url("/icons/checkmark.svg#checkmark")`. The SVGs ship in `@canonical/ds-assets`, but the app must serve them; an unserved icon renders as nothing, with no error.

[`src/routes/icons/[icon]/+server.ts`](../src/routes/icons/%5Bicon%5D/+server.ts) serves them straight from the installed package (no copies to drift), accepting only plain `name.svg` paths. Because it reads the package at runtime, `@canonical/ds-assets` is a production `dependency` (the rock image installs only `dependencies`). App-specific icons go in `static/icons/` with a product prefix (`rocks-*.svg`).

This mirrors Pragma's own SvelteKit boilerplate; it isn't stated in the component docs:

- [Pragma Svelte boilerplate — `routes/icons/[icon]/+server.ts`](https://github.com/canonical/pragma-web/blob/main/apps/svelte/boilerplate/src/routes/icons/%5Bicon%5D/%2Bserver.ts)
- [`@canonical/ds-assets` README — Custom Icons](https://github.com/canonical/pragma-web/tree/main/packages/ds-assets#custom-icons) ("Serve each SVG next to the built-in ones, at `/icons/…`")

## How it's wired

Imported once in [`src/app.css`](../src/app.css):

- `@canonical/styles` — generic tokens + typography (**what we author with**)
- `@canonical/svelte-ds-global-form/index.css` — shared input styles required by `SelectInput`. Inline filters override the default full width; the command builder keeps it.
- `@canonical/svelte-ds-app-launchpad/styles.css` + `@canonical/launchpad-design-tokens/...` — needed so the launchpad components we reuse render correctly

### Launchpad's global stylesheet sits in the lowest cascade layer

Launchpad's global stylesheet (reset, `html`/`body` font and colours, focus outlines) ships unlayered, so `app.css` imports it with `layer(launchpad)`. Launchpad *components* are unaffected: their own CSS stays unlayered.

[`src/routes/+layout.svelte`](../src/routes/+layout.svelte) imports `app.css` first. It declares `@layer launchpad;` before importing `@canonical/styles`, which orders `normalize` before Pragma's component layers. Layer order is fixed on first appearance. This import order doesn't guarantee CSS injection order in development: if Vite injects component styles first, the resets can still strip button and select padding.

Side effects handled in our own styles: `ui/SidePanel` removes the browser's default `<dialog>` padding (the Launchpad reset used to), and rock card titles opt out of Pragma's small-caps `h5`.

### Root classes

[`src/app.html`](../src/app.html) declares Pragma's root contract, `<html class="site comfortable">` ([`@canonical/styles` README, Usage](https://github.com/canonical/pragma-web/blob/main/packages/styles/main/README.md#usage)). The context (`app` / `site` / `docs`) and density (`comfortable` / `dense`) set the size of global controls — `site comfortable` gives 36px controls. Without them global components get no height.

## Migration endpoint

All our authored styles on generic tokens; all components either Pragma components or our own. Launchpad components + `--lp-*` are a bridge removed as each piece is replaced. Brand values, when needed, come from a **theme/mode** overriding the generic semantic tokens (like `@canonical/styles-modes-canonical`) — never a new `--lp-*`-style island.
