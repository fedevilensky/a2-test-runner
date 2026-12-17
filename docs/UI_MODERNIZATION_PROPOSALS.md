# UI modernization: agreed direction and open questions

Status: **proposal only**. No UI implementation is authorized by this document.

## Decisions

- **Visual style:** refined, professional and compact.
- **Mascot:** the supplied image below is the final mascot. Variants are acceptable,
  but none are needed to begin; the supplied image remains the reference.
- **Navigation:** student names and the current student must remain visible while
  viewing a report. Keep run progress in the sidebar so grading can begin while
  tests are still running. The user gauges remaining work by the students after
  the current one in list order; no grading-status tracking is needed. The
  student-name rail should be expanded by default.
- **Setup:** guided, collapsible sections on one page, with a clear snapshot of the
  complete configuration before running. A separate multi-page wizard is not the
  preferred approach.
- **Rerun:** reveal the action on hover; also show it on keyboard focus and on
  touch devices.
- **Stack:** Templ + HTMX + Alpine.js, retaining server-side rendering where possible.
- **Results:** add per-student pass-rate bars. No sorting or filtering is required.
- **Exports:** retain self-contained HTML reports; no CSV or PDF export is needed.
- **Report display:** keep the existing presentation for now; changing the frame is
  not a priority.
- **Theme:** Catppuccin Mocha for dark mode and Latte for light mode.
- **Scale:** design for around 25 students without excessive vertical whitespace.

## Mascot

![Selected mascot](./gopher-mascot-variants.png)

Use the supplied image rather than the earlier generated concepts. Place it sparingly,
for example in the setup empty state or header, without displacing student results or
progress. Any future variants should retain the same character and feel. Attribute the
mascot to Renee French as requested. Verify the source and license of the supplied
file before redistribution; the Go project's [official Gopher images](https://go.dev/doc/gopher/)
are licensed under CC BY 4.0, but the supplied file's provenance is not yet known.

## Proposed design

### Persistent grading sidebar

- Keep a visible, compact student-name rail alongside individual reports. Highlight
  the active student with text or an indicator as well as color.
- Keep the active student's position within the list clear so the students after it
  provide a visual sense of remaining work. A position/count indicator is optional;
  do not imply that viewing a report means grading is complete.
- Keep run status and progress visible in the sidebar while reports are browsed.
  Give the student list the available space and keep log details collapsible.
- Design the list for 25 names with compact rows (the current desktop target is
  24px), no oversized vertical padding, readable text and an independent scroll
  area when the viewport cannot fit all names. Do not promise that all 25 fit on
  every screen while progress remains visible.
- Show rerun actions on hover and keyboard focus; keep them accessible on touch
  devices and preserve descriptive accessible names.
- Preserve access to combined reports, summary, setup and saved static reports.
  Continue to update the active student when navigation occurs inside a report.

### Setup on one page

- Arrange test source, students, build settings and run selection as clearly
  labelled collapsible sections. Show concise current values in collapsed headers.
- Keep a visible pre-run overview of the tests folder, selected students and
  exercises, build options, timeout and incremental setting. Do not hide
  important selections behind multiple pages.
- Keep editing and selecting fast; make “Run selected students” visually primary.
- Retain folder picking, uploads, drag-and-drop, per-student overrides and existing
  validation and error feedback.

### Results and reports

- Refine table typography, borders and status colors while keeping rows compact.
- Add a pass-rate bar **with a numeric value** for each student. Define the zero-test
  state explicitly rather than dividing by zero or presenting it as 100% passed.
- Continue to show existing failure counts and use text as well as color.
- Preserve standalone, self-contained HTML reports and their existing links.
- Do not add search, filtering, sorting or new export formats in this pass.

### Theme, accessibility and responsiveness

- Use Catppuccin Mocha and Latte tokens for surfaces, text, borders, status and
  focus in dark and light modes respectively; retain theme preference behavior.
- Keep contrast sufficient for text, controls and status indicators. Maintain visible
  focus states, semantic labels, keyboard access and reduced-motion support.
- At narrower widths, preserve access to student navigation, active student and run
  progress without obscuring the report. The exact mobile presentation is open; it
  should not weaken the desktop grading workflow.
- Bundle frontend assets locally so the local runner and saved reports do not depend
  on a CDN or network connection.

## Architecture

- **Templ:** render initial page content and server-owned HTML fragments, including
  results and progress where practical.
- **HTMX:** request and replace server-rendered fragments for suitable updates.
  Preserve incremental result updates and avoid unnecessary report reloads.
- **Alpine.js:** manage small, local interaction states such as disclosure panels.
- **Small focused JavaScript:** retain browser-specific interactions where needed,
  including directory selection, uploads and report-frame navigation. Avoid forcing
  these into HTMX if that would compromise behavior.
- Introduce HTML fragment endpoints where appropriate without breaking existing
  JSON API consumers or the self-contained report workflow.

## Implementation sequence

1. Establish compact Catppuccin Mocha/Latte design tokens and accessible controls.
2. Refine the persistent sidebar, active-student indication and run progress.
3. Implement collapsible single-page setup and the pre-run snapshot.
4. Refine results and add numeric pass-rate bars, including the zero-test state.
5. Introduce Templ fragments, HTMX and Alpine incrementally, preserving existing
   interactions and locally served assets.
6. Integrate the supplied mascot in a restrained location and record attribution.
7. Verify desktop grading with 25 students, live progress, report navigation,
   standalone HTML, keyboard and touch access, theme contrast and narrow layouts.

## Attribution follow-up

The user requested credit to Renee French. The supplied PNG's specific source and
license still need verification before redistribution.
