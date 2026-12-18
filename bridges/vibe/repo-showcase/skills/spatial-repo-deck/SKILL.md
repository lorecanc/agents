---
name: spatial-repo-deck
description: Build a standalone presentation SPA in `deck/` for any repository,
  on a 16:9 stage with a slow animated camera between stations, where the
  product's real screens run live inside iframes on an in-browser Demo API and
  the deck explains and operates them. Covers key forwarding between the deck
  and the iframes, a readable type scale, and the offline exports (zip that
  opens from a double-clicked file, PDF, MP4) through the deck_export tool. The
  look is derived from the repo's own design system. Use when asked for an
  interactive presentation, product showcase or demo deck of a codebase, or to
  export an existing deck, in any stack with a web frontend.
---

# Spatial Repo Showcase Deck (`deck/`)

A self-contained Vite SPA in `<repo>/deck/` that turns a codebase into a presenter-ready spatial presentation: fixed 16:9 stage, calm camera moves between stations, overview map, keyboard control, and the **real UI** running on an in-browser Demo API with data that is faithful to the domain.

This skill is repo-agnostic. Nothing here is a fixed colour, font, product term or route: every visual and every word is derived from the repository you are working on (Phase 0 and 1). The numbers below (stage size, type scale, timings) are engine defaults, not brand choices.

It is not a slide deck: each station develops **one idea**, shows it with something that moves or reacts, and every sub-step changes what is on screen.

## Quality bar (read before building)

The finished deck looks like this, in any repo:
- A full-viewport stage with a flat, brand-tinted background per act, a floating HUD (brand pill with act badge, language, map, fullscreen; Back / progress dots / Next), and nothing else chrome-like.
- Stations are either **narrative** (a title, one lead sentence, one dominant visual: a calculator, a diagram, a chart, real KPI cards) or **live** (a compact title, a short explanation and sub-step controls beside or above the real app, which runs in an iframe inside a window frame; the deck can drive it with commands or, optionally, a pointer that dims the rest and explains one element at a time).
- Text is large, contrast is strong, motion is slow and never flashes. The real app is clickable, and the arrow keys still move the deck after a click inside it.
- The deck can leave the browser: one command produces an offline folder (zip) that opens from a double-clicked file, a PDF with one page per stop, and an MP4 recording.

First drafts usually fail in the same ways. Avoid them from the start: inventing a layout instead of building from this blueprint; dark panels on dark surfaces; sub-steps that only zoom; callouts at fixed coordinates; copy that talks about the demo ("real component", file names); decorative stat strips; the embedded app rendered before its locale is loaded; arrow keys that stop working after the first click inside the live app; absolute URLs or module scripts that only work behind a server. Check the draft against this list before showing anything.

## Core principles

1. **One idea per station.** Split until each station has a single dominant visual.
2. **Every sub-step changes the content** (another tab, calculator, route of the live app). A stop that only nudges zoom is a defect; keep a test that proves otherwise.
3. **The deck acts on the real UI.** It drives a real screen with typed commands (type, click, open a wizard) or, optionally, a pointer that finds a real element, dims the rest and captions it, so the mock visibly changes.
4. **Mix full screens and isolated components.** A framed screen with the app shell for end-to-end flows; a bare stage for a single real component without chrome. Alternate for rhythm.
5. **Readable from the back of a room.** On a 1920×1080 stage: title 48 to 64, lead 22 to 26, body 20 to 24, nothing on a station under 17, HUD 14 to 16 real pixels. Keep the sizes as named tokens (see Phase 4) so a rule such as "no text under 17" can be checked by one query. The embedded app is laid out at a desktop width and scaled as a whole, so its UI fits without cropping.
6. **The repo's design system wins.** Re-skin nothing: import its stylesheet, tokens and fonts, and let the deck inherit them.

## Phase 0: Design translation (repo's design system → deck)

Do this once, in writing, before any layout:

1. **Find the tokens**: global stylesheet, Tailwind/theme config, CSS variables, font files. Record: brand ink (darkest text colour), brand accent, one or two secondary hues, neutrals, success/warning/danger, display font, text font, numeric font if any, radius scale, shadow style.
2. **Define surface roles** (derive, do not invent):
   - `dark`: the darkest brand colour, used only to frame content;
   - `light`: the lightest neutral, where most reading happens;
   - `accent`: a deep secondary hue for the closing act;
   - `panel`: white (or the app's card colour) on which all text is read;
   - `ink` / `ink-soft`: panel text colours; check each pair for 4.5:1 and adjust the soft ink if needed.
3. **Map the type scale**: display font for titles and big numbers, text font for everything else, tabular numerals for money and percentages. Keep the host's weights and tracking.
4. **Map act colours** to those surfaces, with enough contrast between acts to feel like a journey (dark → light → accent is the default; fewer acts if the product is small).
5. **Decide the audience language(s)** and the dictionary shape. If Italian is among them and the `italiano-decente` skill exists, load it.

If the repo has no usable design system, pick one restrained palette (one ink, one accent, neutrals) and one font pair, and say so in the plan.

## Phase 1: Discovery and ground truth

Inspect in parallel before writing code:

1. **Domain and ground truth**: README, project guidelines, business specs, formulas, glossaries. Never invent numbers that break domain invariants.
2. **Frontend architecture**: package manifest, router and its route tree, state store, i18n (check **when** catalogs load), API client.
3. **API transport and auth guards**: how data is fetched, what triggers redirects (non-JSON content type, 401), what headers are required.
4. **Component inventory**: 3 to 5 full screens for framed live stations; 4 to 6 atomic components for isolated stages.
5. **Units per field**: verify how values are stored and displayed. For example, a completion rate of 25% might arrive as the fraction `0.25` or the whole-percent value `25`; format it according to the actual API contract.
6. **Demo scenario**: pick one coherent scenario with synthetic records and totals that reconcile everywhere in the deck. Do not copy customer names, identifiers, or production records.

## Phase 2: Architecture blueprint

`deck/` is a sibling Vite app that never modifies host backend, frontend or CI:

```text
deck/
├── index.html  demo.html    # deck entry and the live-screen entry (the iframe document)
└── src/
    ├── main.tsx                 # install Demo API, hydrate stores, AWAIT locale catalog, then render
    ├── App.tsx                  # Stage16x9 + CameraWorld + StationSlot; lazy mount of live stations
    ├── format.ts                # locale-safe currency/number/percent
    ├── styles/deck.css          # host css import + @source + surface tokens + type tokens + containment
    ├── styles/demo.css          # the iframe document: host css + hide dev-only nav
    ├── content/copy.ts          # typed per-language dictionary; arrays per sub-step (leads, guides)
    ├── engine/
    │   ├── deckConfig.ts        # STATIONS (grid + serpentine), SUB_STEP_COUNTS, CAMERA_STOPS
    │   ├── Stage16x9.tsx  CameraWorld.tsx  WorldConduits.tsx
    │   ├── useDeckNavigation.ts # #step-N hash, key handling in capture, overlay dismissal on step change
    │   ├── deckKeys.ts          # shouldLeaveKeyToWidget, dismissOverlays (shared with the iframe side)
    │   ├── DeckHud.tsx          # large controls, contrast per surface, no full-screen wrapper
    │   └── OverviewMap.tsx      # bands computed from stations; aspect from world bounds
    ├── demo/                    # runs inside the iframe
    │   ├── main.tsx             # Demo API, locale from the query string, render DemoScreen
    │   ├── DemoScreen.tsx       # providers, MemoryRouter, link interception, state and command intake
    │   ├── screens.tsx          # one component per live screen: shell + host page + command handlers
    │   ├── protocol.ts          # typed messages and their guards
    │   ├── keyForwarding.ts     # navigation keys → parent
    │   └── origin.ts            # postMessage target, sender check and request base that also work on file:
    ├── components/
    │   ├── LiveScreenFrame.tsx  # window chrome, theme toggle, scaled iframe, message host
    │   ├── LiveAppShell.tsx     # host route tree in MemoryRouter (used by demo/screens.tsx)
    │   ├── StationHeader.tsx  Reveal.tsx  AnimatedNumber.tsx
    │   └── optional: LiveGuide.tsx (pointer, see below), SubStepTabs.tsx, LiveStationLayout.tsx
    ├── mocks/ demoData.ts installDemoApi.ts
    ├── stations/NN-*.tsx
    └── __tests__/
```

Keep `subStep` as the **single source of truth**: tabs and buttons inside a station call `goToStation(id, subStep)` so HUD counter, hash and content never diverge. Local state is only for free interaction inside a view (sliders, a selected node). The iframe never owns navigation: it receives `subStep` and `active` and reports keys.

Component contracts (build them to these):
- **Stage16x9**: a fixed-size (1920×1080) element centred in the viewport and scaled with `min(w/1920, h/1080)`; background colour transitions with the active act.
- **CameraWorld**: all stations laid on a 2-D grid; the camera is a transform of the world to centre a target with a zoom, driven by a critically damped spring.
- **LiveScreenFrame**: a rounded window with a dark title bar (three dots, title, theme toggle) above a viewport that holds the iframe (see "Live screens in an iframe").
- **Station layouts**: a live station is a narrow column (title, lead, bullets or sub-step card) beside the frame, or a compact header above it. Vary the arrangement between consecutive live stations.
- **DeckHud**: brand pill with act badge, language, map, fullscreen, Back, progress dots, Next. Every piece is `position: fixed` on its own: no element covering the viewport, or the browser's element picker stops on that invisible box instead of the content below it.

## Phase 3: Narrative (derive it from the product)

Build the story from the workflows and capabilities found in Phase 1. Choose the number and focus of acts to fit the product, with clear surface contrast between acts. Give each major workflow stage its own live station and each real workflow step its own sub-step; mount live stations lazily on first arrival and keep them mounted afterwards.

For example, a fictional task tracker could use this three-act outline. Adapt it to the capabilities the actual product supports:

- **Act I, `dark` surface: the problem.** Show four sample tasks and make it clear which ones still need attention.
- **Act II, `light` surface: the workflow.** Filter the task list, open a task, and mark it complete.
- **Act III, `accent` surface: the result.** Show the updated completion count and offer a shortcut back to the live workflow.

Snake the stations over rows (left to right, down, right to left, down…) so conduits between them are short.

## Phase 4: Surfaces, motion, accessibility

**Surfaces.** On dark and accent stations the background only frames content; reading happens on `panel`. Never dark panels on dark surfaces, translucent white small text, or accent-on-accent. Keep the tokens in `deck.css` and a `contrast` test that parses them and asserts 4.5:1 for every text/surface pair in use. Check small text on tinted surfaces too: a brand colour that passes as a large heading often fails as 17 px body (about 4.2:1 is common), so use a darker shade for text and keep the brand shade for fills. On a saturated accent surface use full white, not translucent white.

**Type tokens.** Declare the scale once in the Tailwind theme (`--text-deck-meta` 17, `label` 18, `small` 19, `body` 21, `large` 24, `heading` 27, in stage pixels, each with a line height) and use only these utilities on stations; titles stay in their own 44 to 72 range. Nothing on a station goes below `meta`. The HUD sits outside the scaled stage, so its sizes are real pixels (at least 14, touch targets at least 44). Dense stations get a word budget (card body about 22 words, lead about 35, bullet about 14) instead of smaller type. After a typography change, query the rendered DOM for any station element under 17 px and any station taller than the stage.

**Motion (slow, calm, no flashing).**
- Appear: fade plus 16 to 24 px of travel, 0.5 to 0.8 s, ease-out; stagger 0.15 to 0.25 s. Count-ups 1.5 to 2.3 s, restarted on activation.
- Camera: critically damped spring (no overshoot).
- Forbidden: infinite pings and pulses, scale pops on selection, blur-and-scale exits, visible spring bounce, anything blinking, large high-contrast area changes, more than 3 changes per second. Looping decoration only on 10 s+ cycles and a few pixels of travel.
- Never cross-fade two scenes made of large light panels over a dark background (both show at half opacity and read as a flash). Fade out, swap, fade in in sequence, or do not fade.
- Selection feedback changes one property only. Keep containers (min-height) stable when content swaps.
- Respect `prefers-reduced-motion` everywhere.
- `motion` owns `transform`: never set a `transform` style on an element that also animates `scale`/`x`/`y`; put the static translate on a plain wrapper.
- Guided sequences must not exceed about 10 s per step.

## Phase 5: Host integration and Vite hygiene

1. **CSS.** Import the host stylesheet in `deck.css` and in `demo.css` (the iframe document is a separate page and needs its own copy) and add `@source` for the host sources (Tailwind v4), plus the deck sources when the host stylesheet is the only entry. Containment on the deck side: `.deck-live-screen { position: relative; transform: translateZ(0); contain: layout style; overflow: clip; isolation: isolate; }`. Inside the iframe `h-screen` and media queries are real, so do not override them. Hide developer-only host entries with CSS in `demo.css`, never by editing host code.
2. **Vite.** Mirror host aliases; `resolve.dedupe` for every stateful singleton; exact aliases for `react`, `react-dom`, `react-hook-form` to concrete files so tests never load a second copy; `server.fs.allow` for `deck/` and host `src/`. Declare both HTML entries (`index.html`, `demo.html`) in `build.rollupOptions.input`.
3. **Providers and navigation, inside the iframe** (`DemoScreen`): query client (retry false), `MemoryRouter`, tooltip provider; stop wheel propagation. Route only allowlisted demo destinations through `MemoryRouter`. Block native link navigation, form submissions, downloads, popups and programmatic redirects from the embedded app, even for same-origin URLs: a capture-phase click handler on the app root that cancels downloads and `/api/` links and routes allowlisted paths through the router. Handle supported form actions through mocks. Use `form-action 'none'` as a backstop for forms; `connect-src` alone does not control navigation.
4. **Demo API.** Before host code can issue requests, replace its actual transports (fetch, Axios/XHR, WebSocket, or others found in discovery) with in-browser mocks. The iframe is its own window: install the mocks in `demo/main.tsx`, before importing or rendering any host code, and again in the deck window if deck stations use host code. Allow only explicitly mocked operations, including routes outside `/api/*`; reject unknown requests locally and never fall through to a live backend. Back this up with a browser network policy such as `connect-src 'none'` for in-memory mocks, and keep form actions and app navigation inside the demo. Return JSON where the host expects it. Keep mutations and `resetDemoApi()` in memory; use an in-memory or deck-specific storage adapter and never touch host draft or session keys. If persistence cannot be redirected, use a dedicated origin without access to host credentials or storage. Import host entity types into `demoData.ts` so `tsc` catches drift; no `as any`. Resolve request URLs against `requestBase()` (see "Opening from a file"), never `window.location.origin`.
5. **Locale readiness.** Render the deck and the iframe entry only after the locale catalog is loaded (`.then(render)`; top-level await breaks the default target). The iframe reads its first language from the query string, then follows `deck:state`; key the embedded router and the host page on the locale.
6. **Ports.** A stale `vite preview` may hold the default port; if the dev server moves port, point scripts at the new one, or you screenshot an old build.

## Live screens in an iframe

Each live station embeds the host screen through `demo.html?screen=<id>&lang=<code>`. The iframe gives the app its own viewport, CSS scope, `h-screen`, media queries and portal root (dialogs and menus stay inside the frame instead of escaping the scaled stage), and the host stylesheet cannot leak into the deck.

- **Fit.** Lay the app out at a fixed logical desktop width (for example 1440) and scale the whole iframe: `scale = viewport.clientWidth / LOGICAL_WIDTH`, iframe `width = LOGICAL_WIDTH`, `height = viewport.clientHeight / scale`, `transform: scale(scale)`, `transform-origin: top left`, inside a measured `overflow: hidden` box (`ResizeObserver`, guard `clientWidth === 0`). Use layout sizes, not `getBoundingClientRect`, so the stage's own scale does not count twice. Pointer and click events keep working because the browser maps the transform.
- **Source.** A relative `src` (`demo.html?...`, no leading slash) so the same build works from a sub-path and from a file. The initial language goes in the query; later changes travel as messages.
- **Mount.** Lazily on first arrival, then keep mounted. Keep the iframe's state between visits and reset it explicitly (`active` false closes dialogs and wizards).
- **Protocol** (typed in `demo/protocol.ts`, with guards that return `null` for anything else):
  - iframe → deck: `deck:ready` (once its listener exists), `deck:key {key}`;
  - deck → iframe: `deck:state {lang, active, subStep, dark}` (sent after `deck:ready` and on every change), `deck:command {seq, command}` where `command` is a typed union (`openWizard`, `sendPrompt {text}`, ...). The `seq` makes the same command repeatable.
  - Commands are the default way to drive a live screen: the iframe performs them with the native value setter plus a bubbling `input` event, or a click, so the mock visibly changes. Buttons in the station column post commands; sub-step changes arrive as `subStep` and make the screen show another tab, route or panel.
- **Theme and language** are deck state: the iframe toggles `documentElement.classList` for dark and calls the host i18n on `lang`.
- **Overlays.** When `active` or `subStep` changes, close open dialogs and menus and release focus in the iframe (`dismissOverlays`), so Space or Enter cannot reactivate a leftover control.
- **Wait for it in tests and exports:** every iframe has `#root` with children before the deck is considered settled.

## Opening from a file (`origin.ts`)

An exported deck is opened by double-clicking `index.html`. On `file:` every page, iframes included, has an opaque origin (`"null"`), so `window.location.origin` is not usable. Put three small helpers in `demo/origin.ts`, used by the frame, the iframe entry and the Demo API:
- `messageTargetOrigin()`: `"*"` on `file:`, otherwise the page origin;
- `isTrustedMessage(event, expectedSource)`: on `file:` the only proof of the sender is the window itself (`event.source === expectedSource`), otherwise compare `event.origin`. Deck side: `iframe.contentWindow`; iframe side: `window.parent`. Ignore a message from anything else;
- `requestBase()`: a fixed fake base (`http://deck.local`) on `file:`, otherwise the page origin, for `new URL(path, base)` in the mocks.

A template of these helpers is in the pack's `resources/repo-showcase/deck-export/templates/origin.ts` (under the OpenCode config directory). Test them with three cases: over http the page origin is used and a message from another origin is rejected; on `file:` (stub `location` with `protocol: "file:"`) the target is `*` and the request base is the fixed fake one; on `file:` only a message whose `source` is the expected window is trusted, whatever origin it reports. Also avoid absolute asset URLs (`/logo.png`): use `import.meta.env.BASE_URL` or imports.

## Keys across documents

Keyboard handling is shared between the deck window and the iframes (`engine/deckKeys.ts`):
- `shouldLeaveKeyToWidget(event)` decides who wins. A text field (non read-only `input`, `textarea`, `contenteditable`) keeps Left/Right/Home/End only while it contains text and PageUp/PageDown only when it scrolls; printable shortcuts (`o`, `f`, digits, Space) always stay with the field. An open popup (`menu`, `menuitem*`, `listbox`, `option`, an expanded `combobox`, a native `select`) and a `slider` keep their arrow keys. Tabs, tablists, radio groups, buttons and cards do **not** block the deck: the presenter just clicked one and expects the arrows to move on.
- The deck listens on `window` in the **capture** phase and calls `stopPropagation` for the keys it handles, so a tab widget does not also change tab. Space is ignored on interactive elements (buttons, links, tabs, switches).
- In the iframe, a capture listener forwards the navigation keys (arrows, PageUp/Down, Home/End, Space, `o`, `f`, digits; no modifier keys) as `deck:key`, unless `shouldLeaveKeyToWidget` says the widget needs it; the deck re-dispatches them as a `keydown` on its own window, so one handler serves both. Do not forward when `window.parent === window` (iframe opened alone).
- `dismissOverlays()` sends a synthetic Escape from the focused element while an open dialog, alertdialog, menu or listbox exists (one attempt per animation frame, at most 4, which covers a select inside a dialog), then blurs the focus. Call it on every step change. If the overlay survives, move on anyway.
- Keys to support: Left/Right, PageUp/Down, Space, Home/End, digits, `O` map, `F` fullscreen, `Esc` (closes the map, otherwise blurs the field). Hash sync `#step-N`.
- Test it in a real browser, not only in jsdom: Radix-style overlays listen for Escape on `document` in the capture phase, which jsdom does not prove.

## The pointer (optional guide that operates the UI)

Commands (above) are enough for most live stations. Add a pointer when a station has to explain several elements of the real screen one after another. It runs **inside the iframe**, in the same document as the elements it finds; the deck only tells it which step to play (`deck:state`) and when the presenter armed it.

- A step is `{ find(root) → element, label, side, action? }`. `find` locates the real DOM element (by `data-testid`/`data-slot`, index, input value, text pattern); never hard-code pixel coordinates.
- One step at a time: short delay, the ring glides to the element (geometry tween, no pulsing), the label fades in, then the action: `type` (native value setter plus a bubbling `input` event so React `onChange` fires; progressive for search boxes, `instant` for numeric fields) or `click`. Re-measure after the action (layout shifts), hold, fade, next.
- **Dim** (optional `dim`): everything but the target is shaded by a separate layer (large box-shadow) that follows the ring geometry, fades in slowly (about 1.1 s), out faster (0.5 s), stays on between pointers of one step, and never blocks clicks. Do not bake the shade into the ring's own shadow: it appears at full strength with the ring and flashes.
- Missing element: retry for a few seconds, then skip.
- Measure with `getBoundingClientRect` relative to the guide's root inside the iframe; the iframe's own scale is applied outside, so no stage-scale correction is needed there.
- Choose actions with visible impact (filter a table and its KPIs, reveal archived rows, change a value that moves totals, open a detail route). Avoid actions that open portals (popovers, selects): a portal would leave the highlighted area.
- Caption in empty areas, never over the values that change. Memoise the steps array.
- Restart on every arrival (key the guide on a visit counter that bumps when the station becomes active again, plus the sub-step).
- **The presenter starts it.** The first "next" on a guided stop is consumed and arms the guide; a hint pill shows meanwhile; the armed state is keyed by stop id.
- **Guided camera.** The guide can report the element centre in station coordinates and a zoom (wide 1.2, medium 1.3, small 1.4); the deck clamps it inside the station and passes a modified stop to the camera. Convert iframe coordinates with the iframe scale.

## Copy, brand and anti-LLM rules

1. No vanity stat strips, no off-brand uppercase eyebrows above titles, monospace only for literal code.
2. No meta-dev copy: no file paths, component names, "Demo API", "real component", "LIVE DEMO" pills, sparkle icons.
3. No decorative numbering of non-sequential cards; no raw enum identifiers in UI text (keep ids in code, labels in the dictionary).
4. Write for the audience's supported locales; all locale dictionaries share one type.
5. Derive displayed totals from the same demo records across stations, so a change in the live workflow agrees with the summary.

## Phase 6: Verification

1. `cd deck && npm run typecheck && npm test && npm run build`.
2. Tests to keep: hero render, stop progression, hash sync, map jump, language switch, shortcut guards; **every sub-step of every station renders different content**; calculators recompute; contrast on the tokens; no vanity strings, filenames, em dashes or raw enums in the copy. For the live screens: `deckKeys` (empty versus filled text field, printable keys kept by fields, tabs and buttons not blocking, open menus and sliders keeping arrows, `dismissOverlays` closing a dialog and releasing focus), the protocol (state applied, command opens the wizard or types the prompt, a message from another origin or window ignored), key forwarding (navigation keys forwarded, widget keys kept, Space left to buttons), `origin.ts` on `file:` and over http, and a deck test that each live screen mounts its iframe only after the first visit and that a forwarded key advances the deck. If a pointer exists: fake timers (label shows, input typed, button clicked, missing element skipped).
3. **Visual QA.** Drive Chrome at 1920×1080, wait for the hash and a reload, capture each stop (and timed shots of a guided sequence). Check: no dark-on-dark text, no panel under the HUD, no empty third of the stage, no cropped app inside its frame, sane numbers, no console errors, no unhandled `/api/*`. In the live stations open a dialog, click a tab, then press the arrow keys: the deck must advance and the dialog must close. Pick the HUD and a station title with the browser's element picker: it must select the element, not an invisible full-screen box. If you cannot inspect the images, delegate to `flow-eye` when available (max 6 screenshots per call, never two against the same Chrome); otherwise report that the screenshots were not visually reviewed.
4. Re-check at 1366×768 and 1280×720 and with `prefers-reduced-motion`. Measure the rendered type: no station element under 17 px, no station taller than the stage, text/background pairs read from the rendered colours at 4.5:1 or better.
5. In a browser test of the built deck, point the app at a test backend and make an unmapped read and write through each host transport, including an endpoint outside `/api/*`. Assert they fail locally and the backend receives neither. Seed a sentinel host draft and verify that visiting and replaying live stations leaves it untouched.
6. Verify that an allowlisted demo link changes only the memory route. With the built deck served alongside a test backend, exercise an embedded link, form submission, popup, and programmatic redirect to an unmocked same-origin destination outside `/api/*` (for example, `/sample-export`). Assert that the page stays in the deck, no popup opens, and the backend receives no request. Repeat the network checks from inside an iframe: it is a separate window with its own transports.

## Phase 7: Export (offline zip, PDF, MP4)

Do this once the deck is stable. The exporters open the **offline build** in Chrome, so a deck that cannot run from a double-clicked file cannot be exported either.

**Contract the deck must keep** (the exporters rely on exactly this):
- `#step-N` selects camera stop `N` (0-based) and the hash updates when the deck moves; the Right arrow advances one stop;
- a stage element with `data-testid="deck-stage-16x9"`;
- one `button` per stop inside `nav[aria-label="Deck progress"]` (this is how the number of slides is read);
- the camera is moved with CSS transforms on elements matching `[style*="will-change"], .deck-world-grid`, so the exporter can tell when it has stopped;
- live screens are iframes whose document gets children in `#root` once rendered.
Any of these can be changed with options (`--stage`, `--progress`, `--camera`) when a deck differs.

**Offline build.** `vite build --mode standalone` with `base: "./"`, classic `defer` scripts instead of `type="module"` and `crossorigin` (Chrome refuses both on `file:`), and IIFE bundles. An IIFE holds one entry, so there is one pass per HTML entry (`index.html`, `demo.html`), chosen with the `DECK_ENTRY` environment variable (`main` | `demo`), emptying the output folder only on the first pass. Output goes to `dist-standalone/`. The pack's `resources/repo-showcase/deck-export/templates/vite.standalone.snippet.ts` is the config to merge. Combined with "Opening from a file" this makes the folder work without a server; Chrome and Edge are the supported browsers, Firefox and Safari are not verified.

**Producing the files.**
- With opencode, call the `deck_export` tool (pack `repo-showcase`): `init` once, then `export` with `targets` among `zip`, `pdf`, `mp4`. `init` copies the runner into `deck/scripts/`, adds `export:zip|pdf|mp4|all` to `package.json`, ignores `export/` and `dist-standalone/` in the deck, and lists what is still missing; fix those (standalone mode in `vite.config`, `npm i -D playwright-core`, Chrome, `ffmpeg`, `zip`), then export. A failure with class `env` means one of those is missing.
- Without opencode (CI, a colleague's machine, Claude Code or Codex through the bridges, which do not carry tools), copy `export.mjs` and `export/*.mjs` (not the tests) from `resources/repo-showcase/deck-export/` of the agents catalog into `deck/scripts/`, add the npm scripts, then: `npm run export:zip`, `export:pdf`, `export:mp4`, or `export:all`; options `--dwell` (MP4 seconds per slide, default 3), `--settle` (ms after the camera stops, default 600), `--name`, `--title`, `--readme`, `--viewport`.
- Files land in `deck/export/`: `<name>.zip` (a folder with the offline site and a short readme; pass `--readme` for the audience's language), `<name>.pdf` (one 16:9 page per stop), `<name>.mp4` (a real recording at 1920×1080 with the camera moves, each stop held for `dwell` seconds).

**How the runner works** (useful when something looks wrong): it opens `dist-standalone/index.html` through `file://`, waits for the iframes to render, for the camera transforms to stay unchanged for 300 ms, and for the settle time; the PDF takes a screenshot per stop and prints them as pages; the MP4 records a CDP screencast with a timestamp per frame (so still slides are single long frames) and encodes it with `ffmpeg`. Exports are the output of a build: run them from a clean checkout of the deck's sources and never commit `export/` or `dist-standalone/`.

**Verify the export.**
1. Unzip into a folder outside the repository, open `index.html` by double-clicking, check there are no console errors, the live screens render, the arrows work, and `index.html#step-<last>` opens the last stop.
2. PDF: the page count equals the number of progress buttons; open a hero, a live and the final page.
3. MP4: duration is about `slides × (dwell + transition)`; run once with `--dwell 1` and once with `--dwell 2` and check the difference is about one second per slide; extract a frame in the middle of a hold and check it is the right slide.
4. Keep a test for `origin.ts` (the three cases above) and one that the progress buttons match the number of camera stops.

## Anti-patterns

- Zoom-only sub-steps; stops repeating the previous view.
- Dark panels on dark surfaces, small captions, text under 4.5:1.
- Callouts at fixed coordinates or covering what changes.
- Infinite pulses, bouncing springs, scale pops, blur exits, layout jumps.
- Rendering the embedded app before its locale loads.
- Converting every percent field to a fraction without checking.
- Touching host production code: all wiring stays inside `deck/`.
- Starting from a blank layout instead of the blueprint, or from a documentation-site look.
- A full-screen wrapper for the HUD (the element picker lands on it), or any invisible overlay above the content.
- The live app embedded in the deck's own document, sharing its CSS, viewport and portals, instead of an iframe.
- `postMessage` with the default or `location.origin` target, or a sender check by origin, on a deck that must open from `file:`.
- `sandbox` or CSP attributes on the iframe that block its scripts, its messages or its `file:` load.
- Arrow keys swallowed by tabs, buttons or a leftover dialog after a click in the live app; a forwarded key handled twice.
- `type="module"`, `crossorigin`, absolute asset URLs or `window.location.origin` in the offline build.
- Exporting from a dev server or a stale build, or committing `export/` and `dist-standalone/`.
