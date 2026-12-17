# UI modernization implementation plan

**Status:** Handoff for implementation; no application changes are authorized by
this document alone.  
**Input:** [Agreed proposal](../UI_MODERNIZATION_PROPOSALS.md), user decisions
through December 17, 2026, and the current repository.  
**Scope:** Refine the local grading UI without changing its test-runner behavior.

## Desired outcome

A refined, compact, Catppuccin Mocha/Latte-themed local UI where the student list, current
student and live run progress remain available while grading; setup is guided by
collapsible sections on one page; and summaries include pass-rate bars. Keep Templ
server rendering, introduce HTMX and Alpine.js where useful, and preserve
standalone HTML reports. Use the supplied mascot as the final character.

The user estimates remaining grading work visually from the students **after**
the active student in list order. Do not add a grading-status model or equate
opening a report with grading it.

## Inputs, assumptions and unresolved decisions

- The requirements below are traceability labels derived from the user's proposal,
  not IDs from a separate formal specification. No project constitution or
  topology document was found; the constraints in this plan derive from the
  proposal, existing behavior and repository guidance, not an invented
  project-wide policy.
- Keep the student-name rail expanded by default. Keep the existing report frame
  and light-theme behavior unless a change is needed for the agreed goals.
- Use Catppuccin Mocha for dark mode and Latte for light mode, with semantic
  color tokens and the existing theme preference behavior.
- The selected image is [`../gopher-mascot-variants.png`](../gopher-mascot-variants.png).
  It is a single supplied mascot, not a sheet of variants. Do not overwrite or
  regenerate it. Credit Renee French as requested. Verify its provenance and
  applicable license before redistribution; do not assume the supplied file
  itself has the same license as an official asset.
- Existing result reports currently load Chart.js from a CDN. Their HTML is
  portable, but their charts are **not currently fully offline**. Address this
  explicitly rather than claiming the baseline already meets the offline goal.
- Existing unsaved or untracked work is user-owned. Inspect `git status` before
  implementation; preserve the proposal and supplied image.

## Requirements

| ID | Requirement |
|---|---|
| REQ-01 | Refined, compact design with Catppuccin Mocha dark and Latte light themes. |
| REQ-02 | Keep student names, active student and their ordering visible during report review; support about 25 students without oversized rows. |
| REQ-03 | Keep run progress and report browsing available concurrently; rerun remains accessible. |
| REQ-04 | Use guided collapsible setup sections on one page with a complete pre-run snapshot. |
| REQ-05 | Preserve folder selection, uploads, selections, build overrides, execution, error handling and report navigation. |
| REQ-06 | Add per-student numeric pass rates and visual bars, including a no-tests state. |
| REQ-07 | Use Templ SSR with locally served HTMX and Alpine; preserve APIs and browser-specific behavior. |
| REQ-08 | Preserve and make self-contained HTML reports usable offline without new export formats. |
| REQ-09 | Use the supplied final mascot sparingly, credit Renee French and verify its license before redistribution. |
| REQ-10 | Preserve accessible keyboard, focus, touch, responsive and theme behavior. |
| REQ-11 | Verify behavior, visual density, report portability and regressions with focused tests and browser checks. |

## Current architecture and non-negotiable behavior

- `server/page.templ`, `server/page.css`, `server/app.js` and `server/assets.go`
  own the local shell; `server/page_templ.go` is generated. The HTML currently
  starts with a loading sidebar, then the JavaScript fetches data.
- `server/server.go` registers the shell, JSON APIs, `/reports`,
  `/reports/{student}`, and `/static/`. Keep existing methods, URLs, response
  content types and JSON shapes; add separate HTML fragment routes if needed.
  Keep the existing loopback, origin and cross-site checks for all new routes.
- `server/app.js` currently handles browser folder picking and cancellation,
  recursive folder upload/drop, student deduplication, per-student overrides,
  exercise discovery and stale-response rejection, case selection, indeterminate
  parent checkboxes and run submission. Preserve these behaviors.
- `/api/run` consumes `service.Config`, with timeout converted to nanoseconds;
  empty exercise selection denotes all exercises. A run returns 202 and a
  concurrent run returns 409. Partial runs merge unselected results rather than
  discarding them.
- Status polling is non-overlapping and approximately once per second; results
  refresh on revision changes. Student results are published as the run proceeds.
  Do not replace editable setup DOM, lose focus or reset the open report when
  updating progress or results.
- Report selection is an iframe boundary. Preserve live and static reports,
  modified-click link behavior, previous/next navigation inside the frame,
  active-row synchronization and current report refresh after rerun. Examine the
  combined report's hash/history behavior as well as iframe `load` events.
- `templates/*_report.templ` and `templates/components/*` generate both live and
  static reports; `report_publish.go` writes them atomically and updates affected
  neighbors. Keep static report links working outside the server.
- Keep Templ escaping and safe text insertion for student names, paths and
  diagnostics. Do not introduce raw HTML from those values.

## Planning constraints and guidelines

- Preserve functionality, data, local-only execution and the user's compact
  grading workflow. Do not add sorting, filtering, CSV/PDF, grading tracking or a
  multi-page wizard.
- Use semantic HTML, keyboard-operable controls and visible focus indicators.
  Keep 24px desktop list rows for ordinary single-line names as the starting
  density target; do not truncate accessible names. Allow long names to wrap or
  otherwise remain fully discoverable. Touch targets may be larger.
- Keep scripts and styles local. Pin and record licenses for third-party assets;
  avoid external CDN/runtime dependencies. Do not silently hide request failures.
- No matching migration guidelines were found in the available Struts-to-Spring
  and Spring scaffolding catalog; this is a Go/Templ UI change, not that migration.
- Regenerate `*_templ.go` from Templ sources (`go tool templ generate` or
  `go generate ./...`) and commit generated output with its sources when the
  implementation is eventually committed.

## Implementation steps and tasks

Tasks are ordered by dependency; complete a step's checks before starting work
that relies on it. Exact new file names are suggested, not a mandate to add
unnecessary abstraction.

### Phase 1 — Baseline and dependency foundation

**1.1** Capture existing workflows and assets (REQ-05, REQ-08, REQ-11).

- [ ] T001 [Plan:1.1] Inspect `server/app.js`, `server/server.go`,
  `templates/index_report.templ`, `templates/student_report.templ` and
  `report_publish.go`; record current live/static navigation, API responses,
  CDN use and the browser viewport/data used for before/after comparison.

**1.2** Establish locally bundled dependencies (REQ-07, REQ-10).

- [ ] T002 [Plan:1.2] Select and pin compatible HTMX and Alpine.js releases,
  vendor their distribution assets and licenses locally, embed/serve them via
  `server/assets.go` and `server/server.go`, and load them from
  `server/page.templ`; avoid introducing a build system unless necessary.

### Phase 2 — Theme and layout foundations

**2.1** Establish visual tokens and accessible controls (REQ-01, REQ-10).

- [ ] T003 [Plan:2.1] Refactor `server/page.css` into semantic Catppuccin Mocha/Latte
  surface, text, border, accent and status tokens; retain light mode, saved/system
  theme behavior, contrast, focus visibility and reduced-motion behavior.

**2.2** Preserve theme behavior in reports (REQ-01, REQ-05, REQ-10).

- [ ] T004 [Plan:2.2] Review `templates/components/theme.templ` and the inline
  styles/scripts in the three `templates/*_report.templ` files; align report
  presentation without breaking standalone files, their independent theme
  toggle or shared preference. Regenerate generated Templ files.

### Phase 3 — Persistent grading sidebar

**3.1** Implement the compact, persistent student rail (REQ-02, REQ-10).

- [ ] T005 [US1] [Plan:3.1] Update `server/page.templ` and `server/page.css` so
  the student list is independently scrollable, names remain visible beside a
  report, the active row has a non-color indicator and progress is not scrolled
  away. Use compact desktop rows; preserve full names and offer larger touch
  targets. Avoid a 25-row fit guarantee at every viewport.

**3.2** Maintain navigation and concurrent progress (REQ-02, REQ-03, REQ-05).

- [ ] T006 [US1] [Plan:3.2] Adapt report-list rendering and frame navigation in
  `server/app.js` to keep active-row state through live/static reports, internal
  previous/next navigation, report updates and revision changes. Show rerun on
  hover, keyboard focus and touch; retain existing accessible names and report
  actions. Do not add grading-completion tracking.

### Phase 4 — Single-page setup and review

**4.1** Add guided collapsible sections (REQ-04, REQ-05, REQ-10).

- [ ] T007 [US2] [Plan:4.1] Update `server/page.templ`, `server/page.css` and
  focused `server/app.js` code to group test source, students, build settings
  and run selection into accessible one-page disclosures. Alpine may manage
  local disclosure state; preserve all current inputs and individual overrides.

**4.2** Add an accurate pre-run snapshot (REQ-04, REQ-05).

- [ ] T008 [US2] [Plan:4.2] Derive a visible, current snapshot from the same
  selected state used by `runStudents` in `server/app.js`: tests folder,
  selected students, exercise/case scope, global and per-student build
  overrides, timeout and incremental mode. Update it after edits and before
  submitting; do not reconstruct an inaccurate or separate payload.

### Phase 5 — Summary and pass rates

**5.1** Render a meaningful pass-rate bar (REQ-06, REQ-10).

- [ ] T009 [US3] [Plan:5.1] Update the student summary in `server/page.templ` and
  its rendering path in `server/app.js` or an SSR fragment: show passed/total
  and percentage plus an accessible bar; show “No tests” or “N/A” for zero
  total, with no division by zero. Keep existing failure and missing-source counts.

**5.2** Keep results dense and readable (REQ-01, REQ-06, REQ-10).

- [ ] T010 [US3] [Plan:5.2] Refine summary tables in `server/page.css` with compact
  rows, readable headers, text alongside status colors and horizontal overflow
  where required. Do not add sorting or filtering.

### Phase 6 — Incremental SSR and local interactivity

**6.1** Introduce server-owned fragments without API breaks (REQ-03, REQ-07).

- [ ] T011 [Plan:6.1] Add minimal Templ HTML fragments and routes in
  `server/page.templ` and `server/server.go` for suitable server-owned status,
  saved-result or summary regions; use HTMX to refresh only those regions.
  Reuse server data aggregation, surface errors and preserve all existing JSON
  endpoints and response contracts.

**6.2** Preserve state and prevent competing refreshes (REQ-03, REQ-05, REQ-07).

- [ ] T012 [Plan:6.2] Integrate the fragments with `server/app.js` so only one
  owner polls each region, status requests do not overlap, revision changes gate
  result refreshes, static republishing still refreshes appropriately, and
  polling never replaces editable controls, focused elements or the iframe.
  Keep picker, upload, run and frame code in focused JavaScript where needed.

### Phase 7 — Portable reports and mascot

**7.1** Make charts work in self-contained reports (REQ-08).

- [ ] T013 [Plan:7.1] Replace the Chart.js CDN dependencies in
  `templates/index_report.templ` and `templates/student_report.templ` with a
  pinned, licensed local distribution embedded into each generated report, or
  another offline solution that preserves the charts. Ensure a single copied HTML
  report works without the server, CDN or sibling assets.

**7.2** Integrate the supplied mascot (REQ-09).

- [ ] T014 [Plan:7.2] Serve a suitably sized local copy of the supplied image
  through `server/assets.go` and use it sparingly in
  `server/page.templ`/`server/page.css`; credit Renee French as requested and
  verify the image's source and license before redistribution. Keep the original
  supplied file intact and avoid using mascot space at the expense of the student
  rail or progress. No new variant is required for this pass.

### Phase 8 — Verification and documentation

**8.1** Add focused automated regression checks (REQ-05, REQ-07, REQ-08, REQ-11).

- [ ] T015 [Plan:8.1] Extend existing `server/server_test.go`,
  `report_render_test.go` and/or `report_publish_test.go` for behavior changed
  by fragments, escaping, zero-test pass rates, offline report dependencies and
  preserved routes; use minimal focused cases rather than constant/style tests.

**8.2** Validate actual grading workflows (REQ-02, REQ-03, REQ-04, REQ-05,
REQ-06, REQ-08, REQ-10, REQ-11).

- [ ] T016 [Plan:8.2] Run the commands and browser scenarios below; update
  `README.md` only where use, local assets, attribution or generation steps
  actually change. Record failures or unverified cases rather than claiming
  conformance from automated checks alone.

## Verification matrix

Use temporary test folders and a temporary output directory, not the user's live
grading results. Do not start a run or overwrite results in an existing shared
server. Browser checks may use a controlled test server and mock data; document
any capability that could not be exercised.

1. **25-student grading:** at 1280×720 and 100% zoom, load 25 students. Measure
   ordinary desktop row height (target ≤24px), confirm the current name and
   students after it are visually distinguishable, and verify independent list
   scrolling leaves progress accessible. Test long names and last-row navigation.
   Do not require all 25 rows to fit simultaneously.
2. **Live run:** start a controlled multi-student run; open an early report while
   progress continues; check counts, activity, errors and log. After revision
   changes, confirm the active row, frame position and unsent setup state remain
   intact. Rerun a student and confirm the changed report updates.
3. **Navigation:** exercise combined, per-student and static reports; use
   previous/next inside the iframe and hash/history navigation; confirm active
   highlighting and modified-click behavior remain correct.
4. **Setup:** test manual and native folder selection/cancellation, base scan,
   upload and directory drop, student deduplication, per-student inheritance,
   full/partial exercise selection, stale scan responses, timeout validation and
   incremental mode. Compare the snapshot with the actual submitted payload.
5. **Rates:** test all-pass, partial-pass and zero-test data. Numeric text and bar
   must agree; zero tests must be explicitly not applicable.
6. **Offline HTML:** copy each generated report to an isolated directory and open
   it with the server stopped and network disabled; verify its chart, theme,
   text and embedded resources. Test relative navigation separately with the
   complete generated report directory.
7. **Accessibility/responsiveness:** test keyboard-only operation, skip link,
   focus after updates, hover/focus/touch rerun, text names, reduced motion and
   light/dark theme persistence. Check normal text contrast ≥4.5:1 and applicable
   UI/focus contrast ≥3:1. At 375px and 200% zoom, ensure report, student
   navigation and progress remain reachable and nothing overlaps or clips.

Run the smallest relevant tests during implementation, then:

```sh
go tool templ generate
go test ./server . ./service
go test ./...
make lint
```

Inspect the generated-file diff after regeneration. Browser tooling is optional
in the current repository; use an available browser/Playwright harness without
adding a permanent dependency solely for a one-off check. Report missing tooling
and any unrun checks explicitly.

## Requirement mapping

| Requirement | Plan items | Expected implementation evidence |
|---|---|---|
| REQ-01 | 2.1, 2.2, 5.2 | `server/page.css`, report theme templates |
| REQ-02 | 3.1, 3.2, 8.2 | `server/page.templ`, `server/page.css`, `server/app.js` |
| REQ-03 | 3.2, 6.1, 6.2, 8.2 | Sidebar, status fragments, `server/app.js` |
| REQ-04 | 4.1, 4.2, 8.2 | Setup sections and snapshot |
| REQ-05 | 1.1, 2.2, 3.2, 4.1, 4.2, 6.2, 8.1, 8.2 | Existing APIs, setup interactions, report navigation and tests |
| REQ-06 | 5.1, 5.2, 8.2 | Student summary, numeric/bar rendering |
| REQ-07 | 1.2, 6.1, 6.2, 8.1 | Local assets, Templ fragments, compatible routes |
| REQ-08 | 1.1, 7.1, 8.1, 8.2 | Report templates, embedded chart code, publication tests |
| REQ-09 | 7.2 | Supplied mascot integration and verified attribution |
| REQ-10 | 1.2, 2.1, 2.2, 3.1, 4.1, 5.1, 5.2, 8.2 | Focus, labels, responsive controls and contrast checks |
| REQ-11 | 1.1, 8.1, 8.2 | Focused automated tests and recorded browser results |
