# Contextual UI for Paseo

**Agents answer with the UI that fits what they are saying: charts for data, claims marked by how sure they are, assumptions you can confirm or correct, plans, diagrams and forms, rendered inline in the Paseo chat.**

![A reply about quarterly signups: three metrics, a line chart and a stacked column chart](assets/screenshot-chat.png)

![A debugging reply: claims marked verified, likely and guess with their evidence, and two assumptions with Right and Wrong buttons](assets/screenshot-claims.png)

Contextual UI is a [Paseo](https://paseo.sh) plugin maintained by [jung-chang](https://github.com/jung-chang). It is a modified fork of [anh-chu/paseo-plugin-genui](https://github.com/anh-chu/paseo-plugin-genui) (Apache-2.0), which was ported from [ComicBit/bb-plugin-genui](https://github.com/ComicBit/bb-plugin-genui) (Apache-2.0). See [What changed from paseo-plugin-genui](#what-changed-from-paseo-plugin-genui).

## Install

```bash
paseo plugin add git:jung-chang/contextual-ui
```

Or from a local clone:

```bash
git clone https://github.com/jung-chang/contextual-ui.git
paseo plugin add ./contextual-ui
```

Requires Paseo 0.14.0 or later. New agents get the component reference in their system prompt; for an agent that already exists, run `/contextual-ui` in its chat.

## What an answer looks like

The agent opens with one plain sentence that gives the answer, then writes a UI spec as a ```ui block. If a block fails to compile, load a file or render, the plugin asks the agent once to fix it. Agents can also pass a spec to the optional `render_ui` tool, which checks it before adding the card.

~~~
```ui
Card("Signups, Q3", [
  Row([Metric("Signups", "12,480", "+38% vs Q2", tone: "good"), Metric("Activation", "61%")]),
  Chart("line", ["Jun", "Jul", "Aug", "Sep"], {Referral: [900, 1600, 2300, 3100], "Paid search": [1500, 1700, 1650, 1620]})
])
```
~~~

Inputs recompute in place without another model call. Buttons and forms send your choice back to the agent, or queue it into your next message.

## Choosing the UI from the content

The prompt tells agents which component fits which kind of content, so the UI follows what the reply is about:

| When the reply… | the agent uses |
| --- | --- |
| carries numbers that compare, change or add up | Metrics above a `Chart`: bar to compare, line or area over time, stacked for parts of a total, scatter, radar, heatmap |
| reports conclusions (a diagnosis, a review, research) | `Claims`, each marked **verified** (with evidence), **likely** or **guess** |
| acts on something it inferred rather than was told | `Assumptions` you confirm or correct in one go, instead of a list of questions |
| weighs options on two measures (impact vs effort, likelihood vs severity) | `Quadrant` with named corners |
| gives a number it is not sure of (forecast, estimate, price) | `Range` with low, likely and high, plus actual or target |
| proposes work | `Plan` you can comment on and approve |
| explains how something works | `Diagram`, `Steps` and `Snippet`s of the key lines |
| shows test, lint, coverage or CI output | `Tests`, `Findings`, `Coverage`, `Pipeline`, loaded from the real report |
| asks you to choose | `Button`s, one `Form`, or `Decision` with weights you tune |

![A planning reply: a Quadrant of features by effort and impact, and a Range of effort estimates](assets/screenshot-planning.png)

![A fix plan with comment actions, queued choices and an Other… box](assets/screenshot-plan.png)

## Look and feel

Components follow the [shadcn/ui](https://ui.shadcn.com) preset [`b1D0dvA8`](https://ui.shadcn.com/create?preset=b1D0dvA8): the **mira** style with neutral colors, Inter and a 10px radius. Its colors, radii, type scale and control heights live in one file, [`client/theme.ts`](client/theme.ts), which every component reads; the light or dark set follows Paseo's theme. Charts are drawn with plain React Native views (columns, lines, areas, points and radar polygons), so they work the same on web, iOS and Android, and untoned series take the preset's chart colors. Sandboxed `app` blocks get the same values as CSS variables (`--background`, `--primary`, `--radius`, `--chart-1`…).

To use a different preset, replace the token values in `client/theme.ts`.

![The same signups reply in dark mode](assets/screenshot-dark.png)

## Components (92 across 10 groups)

| Group | Components |
| --- | --- |
| **Layout** | `Card` · `Row` · `Stack` · `Grid` · `Tabs` · `Details` · `Divider` · `Carousel` |
| **Content** | `Text` · `Callout` · `Draft` · `Metric` · `Badge` · `Icon` · `Assumptions` · `Claims` · `KeyValue` · `Image` · `File` · `Entity` · `Sources` · `List` |
| **Data** | `Table` · `Chart` (bar, line, area, pie, scatter, radar, funnel, heatmap) · `Quadrant` · `Range` · `Sparkline` · `Progress` · `Gauge` · `SegmentedBar` · `Steps` · `Timeline` · `Calendar` · `CalendarHeatmap` · `Tree` · `Code` · `Snippet` · `Diff` · `Diagram` |
| **Media** | `ImageSearch` · `Gallery` · `Map` · `Hotspots` |
| **Inputs** | `Slider` · `Stepper` · `Toggle` · `Choice` · `Radio` · `Select` · `Checklist` · `ListEditor` · `Input` · `TextArea` · `DateInput` · `Rating` · `OptionCards` · `Swatches` · `EditableTable` · `Button` · `Form` · `FollowUps` · `Other` |
| **Widgets** | `Timer` · `Quiz` · `Flashcards` · `Walkthrough` |
| **Project** | `Changes` · `Commits` · `PullRequest` · `Threads` · `Tests` · `Json` |
| **Dev** | `Logs` · `StackTrace` · `Findings` · `Coverage` · `Dependencies` · `Pipeline` · `Benchmark` · `Waterfall` · `Treemap` |
| **Manage** | `Board` · `Roadmap` · `Status` · `Plan` · `Decision` · `Estimate` · `Environments` |
| **Evidence** | `Acceptance` · `Compare` · `Transcript` · `Provenance` |

`Button` takes `variant: primary | secondary | outline | ghost | destructive | link` (outline by default).

## Replies you build

Cards can collect a reply before anything is sent. A button with `Queue(text)` adds its text to your reply instead of sending it. `comments: true` adds a Comment action to each item of a Plan, Steps, List, Table, Findings, Decision or OptionCards, and `editable: true` lets you rewrite an item's text. `Assumptions` queue a confirmation or correction per item, and `Other()` opens a box for anything the agent did not offer. A pill in the composer shows what is queued; the next Send, or Send now in the pill, sends it all as one message.

## Slash commands & surfaces

- `/contextual-ui [prompt]`: send an existing agent the component reference.
- `/contextual-ui-demo [ComponentName]`: insert a live example into the current chat (e.g. `/contextual-ui-demo Quadrant`).
- `/contextual-ui-gallery`: open the **Contextual UI Gallery**, 182 live examples across all 92 components, with a Playground for editing a spec live.
- **Settings → Plugins → Contextual UI**: automatic agent instructions, web lookups (photo search, geocoding, map tiles) and extra folders file reads may use.

![The Contextual UI Gallery on the Chart page](assets/screenshot-gallery.png)

![The Playground: a spec on top, its live card below](assets/screenshot-playground.png)

## What changed from paseo-plugin-genui

- **Theme**: the shadcn preset above, applied to every component through `client/theme.ts`; Card, Button, Badge, inputs, switch, segmented choice, tabs, radio, checkbox and table follow the mira measurements.
- **Charts**: real line, area, scatter and radar charts and vertical, grouped or stacked columns, with axes, grid lines and a tap or hover readout (the upstream renderer drew every type as horizontal bars).
- **New components**: `Assumptions`, `Claims`, `Quadrant` and `Range`.
- **Prompt**: rules that put data in charts, mark how sure a conclusion is, and list assumptions before acting on them; a chart example; more `Button` variants.
- **Names**: plugin id `contextual-ui`, `/contextual-ui*` slash commands.

## Develop

```bash
npm install
npm run typecheck && npm test
paseo plugin install .
paseo plugin reload contextual-ui
```

The prompt lives in [`shared/instructions.ts`](shared/instructions.ts), the component catalog in [`shared/core/catalog.ts`](shared/core/catalog.ts), renderers in [`client/components/`](client/components), and gallery examples in [`gallery/`](gallery). A test compiles every example in the prompt.

### Screenshots

The images above are rendered from the plugin's own components with react-native-web, the gallery served by the plugin's own server code, and made-up data only:

```bash
cd tools/screenshots
npm install
npm run dev          # http://localhost:5199
npm run shots        # writes ../../assets/screenshot-*.png (uses a Playwright Chromium, or set CHROMIUM)
```

The example replies are in [`tools/screenshots/src/specs.ts`](tools/screenshots/src/specs.ts).

## License

[Apache-2.0](LICENSE). Original DSL, component catalog, and gallery examples by [ComicBit](https://github.com/ComicBit/bb-plugin-genui); Paseo port by [anh-chu](https://github.com/anh-chu/paseo-plugin-genui). Excalifont is under the SIL Open Font License (`assets/fonts/Excalifont-OFL.txt`).
