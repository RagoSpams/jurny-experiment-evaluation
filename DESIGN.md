---
name: Jurny — Experiment Evaluation
description: A restrained evaluation workspace grounded in official Jurny assets and explicit evidence.
colors:
  primary: "#3e53ce"
  primary-hover: "#3043b3"
  primary-soft: "#eef0fd"
  actual: "#3e53ce"
  predicted: "#687a24"
  canvas: "#f7f8fc"
  surface: "#ffffff"
  ink: "#141322"
  muted: "#626270"
  border: "#e2e3ec"
  focus: "#6b77e0"
  completed-ink: "#3e603e"
  completed-surface: "#edf5ed"
  failed-ink: "#9b433c"
  failed-surface: "#fcf0ed"
typography:
  headline:
    fontFamily: '"Instrument Sans", system-ui, sans-serif'
    fontSize: "27px"
    fontWeight: 650
    lineHeight: 1.3
    letterSpacing: "-0.025em"
  title:
    fontFamily: '"Instrument Sans", system-ui, sans-serif'
    fontSize: "18px"
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: "-0.015em"
  body:
    fontFamily: '"Instrument Sans", system-ui, sans-serif'
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
  description:
    fontFamily: '"Instrument Sans", system-ui, sans-serif'
    fontSize: "13px"
    lineHeight: 1.7
  label:
    fontFamily: '"Instrument Sans", system-ui, sans-serif'
    fontSize: "12px"
    fontWeight: 500
  metric:
    fontFamily: '"Instrument Sans", system-ui, sans-serif'
    fontSize: "27px"
    fontWeight: 650
    lineHeight: 1.6
    letterSpacing: "-0.025em"
rounded:
  badge: "5px"
  control: "6px"
  navigation: "7px"
  fieldset: "8px"
  card: "9px"
  panel: "10px"
  dialog: "12px"
spacing:
  icon-gap: "8px"
  compact-gap: "10px"
  field-gap: "12px"
  filter-gap: "16px"
  card-gap: "20px"
  section-gap: "22px"
  variant-gap: "24px"
  desktop-gutter: "34px"
  mobile-gutter: "17px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.surface}"
    rounded: "{rounded.control}"
    padding: "8px 13px"
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "8px 13px"
  input:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.control}"
    padding: "9px 11px"
  navigation-active:
    backgroundColor: "{colors.primary-soft}"
    textColor: "#3447b6"
    rounded: "{rounded.navigation}"
    padding: "11px 12px"
  badge-completed:
    backgroundColor: "{colors.completed-surface}"
    textColor: "{colors.completed-ink}"
    rounded: "{rounded.badge}"
    padding: "5px 8px"
  workspace-panel:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.panel}"
    padding: "21px 22px"
  simulation-options:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.card}"
    padding: "14px 18px"
  arm-summary:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.card}"
    padding: "20px"
---

# Design System: Jurny — Experiment Evaluation

## Overview

**Creative North Star: "Operate"**

The implemented direction is **Operate**: a quiet, practical evaluation workspace. White panels sit on a neutral canvas, indigo identifies actions and observed results, and compact typography supports numerical comparison. This is a code-led record of the current interface, not a new visual-world proposal.

Official identity comes from the original local Jurny logo and icon, plus locally hosted Instrument Sans. The logo is the unchanged original PNG (1418 × 491); preserve its proportions. Asset provenance is recorded in `public/brand/provenance.json`. The separate `design/DESIGN.md` is historical scaffold, not the current platform authority. This document describes the evaluation platform; `/customer-data` retains its separate legacy workflow.

**Key Characteristics:**

- Restrained indigo actions on white surfaces and a pale neutral canvas.
- Dense, labeled metrics with tabular numerals and explicit units.
- Persistent mock and independent-prototype disclosures.
- Thin borders and modest corners, with elevation reserved for dialogs.

## Colors

The palette uses official indigo for the primary accent, restrained neutrals for structure, and olive for predicted rates.

### Primary

- **Jurny Indigo** (`primary`): primary actions, link emphasis, checkbox accents and progress. Hover uses `primary-hover`.
- **Pale Indigo** (`primary-soft`): active navigation and running/queued evaluation backgrounds. The legacy variables named `--green`, `--green-dark` and `--green-soft` resolve to indigo values in the current platform stylesheet; their names are not permission to introduce green branding.

### Secondary

- **Prediction Olive** (`predicted`): predicted conversion values and report bars. This is a data role, not a replacement action color.
- Completed badges use the green-tinted `completed-*` pair. Partial/failed badges use the warm `failed-*` pair; text states always accompany color.

### Neutral

- `canvas` surrounds `surface` panels. `ink` carries primary content, `muted` supports descriptions, and `border` separates containers.
- The official site's bright lime is present in asset provenance but is not a reusable platform color token. Do not add it to analytical surfaces merely because the source site uses it.

**The Evidence Color Rule.** In conversion comparisons, actual humans are indigo and predicted rates are olive; preserve labels and numeric values alongside color. Historical trend colors identify configurations instead of actual/predicted roles and require their own legend.

## Typography

Instrument Sans is loaded from `/brand/instrument-sans.ttf`, with variable weights 400–700, normal style, and `font-display: swap`. System sans-serif is the fallback. There is no separate display or monospace family. The platform enables tabular numerals.

The frontmatter records the desktop hierarchy. Page headings use `headline`; panel headings use `title`; smaller headings are 15px/600. Descriptions are 13px, table bodies 12px, table headings and helper text commonly 11px, and secondary metadata commonly 10px. These small labels describe the implementation, not an accessibility certification. Heading descriptions cap at 67ch; other long context notes use explicit text-width limits.

Metric-strip values use `metric`. Arm-rate values are 30px/600 on desktop. Main headings become 25px below 1000px. Form controls increase to 16px at the narrow breakpoint, while chart SVG labels receive larger internal font sizes to stay readable when scaled.

## Layout

The desktop shell has a fixed white sidebar (218px), a content area offset by the same width, and a white top bar (58px). The main area fills available width with padding of 30px 34px 20px. At viewport widths of at least 1700px, the main area centers within a 1600px maximum and uses 35px 45px padding.

The metric strip contains four equal columns with internal separators. Arm summaries and variant fields use two equal columns; report charts use a 1.1fr/1fr split. Common panels have 21px 22px padding and 22px bottom separation. Completed reports lead with the provenance banner and actual/predicted arm-rate summaries; rerun controls and evaluation history sit in a collapsed disclosure below those results. Initial and pending runs keep controls visible. Creation forms cap at 1100px. The design uses observed gaps rather than a universal invented spacing scale.

- At 1250px and below, page actions, reviewer banners and simulation controls wrap; report charts become equal columns and metric values become 24px.
- At 1000px and below, the sidebar narrows to 180px; main horizontal padding is 22px; metrics become two columns; arm summaries, report charts and variant sections become single columns.
- At 650px and below, the sidebar becomes a static horizontal header with a 90px logo and three text navigation links. Navigation icons, resource links, sidebar disclosure and app subtitle are hidden. The top-bar mock disclosure and footer remain. Main horizontal padding is 17px, actions and filters wrap, simulation submission spans the width, and controls use 16px type. Report arm cards use 15px padding with a 14px gap; paired rates use 14px vertical margins to keep the first result near the top.
- Data tables retain readable minimum widths (880px for experiments; 650px within workspace panels) inside horizontal scroll wrappers. Do not compress columns until values become unreadable.
- Print removes navigation, top bar, footer and action controls, removes the sidebar offset, uses a white canvas and avoids breaking major panels across pages. Disclosure in report provenance remains important because the footer is hidden in print.

## Elevation & Depth

Panels and metric strips are flat: white fill, thin borders and tonal separation provide hierarchy. They have no card shadow. The shared native dialog is the exception, using `0 20px 90px #162b2430` and a dark backdrop (`#131f29` at 0.35 opacity). Do not infer a broader shadow scale from this single overlay treatment.

## Shapes

Controls have restrained corners (`control`), navigation slightly softer corners (`navigation`), and data containers use `card` or `panel`. The shared dialog uses `dialog`. Most structural borders are one pixel. Badges are compact rounded rectangles rather than pills; the mock-provider indicator is a small circular dot. Charts use modest bar corner rounding and small filled point markers.

## Components

### Buttons

Primary actions are indigo, white-text controls; secondary actions are white with a gray border. Both use sentence case, 12px/550 text, 18px line height, an 8px icon gap and a 37px minimum height in the platform. Primary hover darkens the fill; secondary hover adds a subtle gray surface. Active buttons move down one pixel. Background and border transitions last 0.15s. Disabled native buttons use half opacity and a not-allowed cursor. Text actions use indigo, transparent backgrounds and an underline on hover.

### Inputs / Fields

Inputs, selects and textareas use white fill, a gray border, `control` corners, 9px 11px padding and a 38px minimum height. Labels are explicit; optional qualifiers and helper text remain separate. Checkboxes use primary indigo. Textareas resize vertically. Date ranges and search/status filters wrap responsively. Errors use text in an alert region rather than color alone.

### Navigation

The labeled primary navigation exposes Overview, Experiments and Benchmarks. The current link has `aria-current="page"`, pale-indigo fill and stronger indigo text. Hover adds a pale neutral background. Preserve the compact mobile text navigation and descriptive accessible label on the linked logo.

### Cards / Containers

Workspace panels group charts or tables; arm summaries pair observed and predicted rates with counts and signed/absolute error; the metric strip pairs every large value with a label and note. Use the existing flat border treatment and component-specific padding. Recent-experiment rows are full linked rows with separators and a subtle hover fill. Empty states use dashed borders and an actionable explanation.

### Status, Loading and Errors

Badges name the state: Not evaluated, Evaluated, Prediction only, Queued, Running, Partial failure or Failed. Never imply validated results from a completed prediction-only run. Loading uses static skeleton blocks in a labeled `role="status"` region; failures use `role="alert"`, explanatory text and Retry. Running evaluations display labeled progress. Global reduced-motion rules disable animations and transitions.

### Import Dialog

The shared native `dialog` opens modally, has an accessible title and close button, and supports Escape and backdrop dismissal. The file drop target is also a keyboard-operable button. Show validation, an editable preview, explicit denominators, template links and disabled busy/save states before persistence. The wide dialog caps at 840px; mobile width is the viewport minus 28px.

### Charts and Evidence

Rate charts pair actual and predicted bars, explicit percentages, text legends, variant labels and an accessible SVG summary. Observed-human uncertainty alone receives whiskers. Trend charts plot monthly mean absolute conversion prediction error in percentage points, label configurations in a legend, and display values at points. They cycle indigo, olive, warm brown (`#a05a3a`) and purple (`#7958a4`); these last two are chart series values, not brand accents. Preserve tables, coverage notes, units and null/missing-value wording alongside charts.

The shell says “Mock outputs · No LLM inference,” and the footer identifies an independent technical take-home prototype with fictional examples. Report provenance distinguishes mock/API output and validated/prediction-only evidence. Keep these visible in their relevant contexts; mock results do not establish measured production model quality.

### Keyboard Focus

Focus indicators are three-pixel outlines offset by three pixels. Explicit button, link, input, select and textarea selectors use the `focus` token and override inherited legacy selectors. Generic focus uses lavender (`#929ce7`), including native disclosure summaries. Preserve visible keyboard focus on both controls and summaries. Browser interaction and full contrast compliance are not certified by this documentation pass.

## Do's and Don'ts

### Do:

- **Do** preserve official local assets, logo proportions and local Instrument Sans.
- **Do** reuse the existing restrained panel, field and navigation vocabulary.
- **Do** show actual/predicted labels, denominators, percentage-point units and coverage notes.
- **Do** retain keyboard focus, native labels, text states, reduced motion and visible retry paths.
- **Do** retain mock, fictional-data and independent-prototype disclosures.

### Don't:

- **Don't** replace official identity with a newly invented visual world or logo.
- **Don't** use chart color alone to explain a result or evaluation state.
- **Don't** present mock results or prediction-only runs as validated production performance.
- **Don't** add decorative card elevation or compress mobile tables into unreadable columns.
