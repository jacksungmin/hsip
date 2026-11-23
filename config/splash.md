<!-- Welcome text on the loading screen. Markdown: paragraphs, **bold**,
     *italics*, links.

     Two or three short paragraphs. The dialog does not scroll, and longer
     text crowds out the progress bar.

     No headings — the dialog supplies its own from `identity.fullName` in
     app.yaml. The first paragraph sits beside the logo at full contrast, the
     rest are muted (styled in SplashDialog.svelte). The "01 Diagnose /
     02 Plan" steps below are part of the app, not content.

     Three tokens are filled in from config/hsip/hsip_program.yaml, so they
     follow that file when the next call for projects updates it:
       {{guidelines}}    - e.g. "2027 TxDOT HSIP Guidelines"
       {{analysisRange}} - the SII analysis period, e.g. "2023-2025"
       {{crashData}}     - e.g. "TxDOT CRIS, downloaded May 19, 2026 (2021-2025 crash years)"
     A "What's new" paragraph was drafted for the 2027 update and dropped on
     Kimley-Horn's advice (2026-11-13): few current users would be surprised
     by the change, and the one-line "Updated for" note is enough. -->

Developed as part of the H-GAC Safety Action Plan, this application is designed
to make applying TxDOT's Highway Safety Improvement Program (HSIP) Safety
Investment Index methodology more streamlined and interactive. **Updated for
the {{guidelines}}.** Crash data: {{crashData}}.

The application is designed with two phases in mind.
**Crash Diagnosis** — explore crash trends for a selected region, then mark
locations for safety improvement by importing a file or drawing on the map. And
**Safety Improvement Planning** — evaluate countermeasures from the HSIP guide,
compare alternatives with the benefit-cost calculation applied automatically,
and export everything as a printable report.

*Note: the High Injury Network (HIN) layers represents the analysis conducted for 
the H-GAC Safety Action Plan which excludes surface streets in Harris County and 
City of Houston.*
