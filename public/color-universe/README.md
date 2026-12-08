# HueSense Color Universe V7 — integrated website

## Launch

Open `index.html` directly in Chrome or Edge, or serve this directory statically. The root repository `index.html` is the same self-contained website for static hosting / GitHub Pages. No API key, build command, or external service is required for the client-side color search.

## Website and algorithm

This release preserves the V7 planet entry, closed-choice questionnaire, color comparison, Color Big Bang, editorial results, recolorable SVG mockups and local galaxy archive. The embedded algorithm is the original HS-COURSE-ABC-20261208.2 / HS-SEARCH-2.0 implementation, not a fixed result palette. It includes the three search routes: original palette retrieval (A), OKLCH extension (B1), and discrete genetic search (B2).

The exact original source modules are also retained in `algorithm/`:

- Seed.gs — versioned questionnaire, terms, stimuli and mapping data.
- Engine.gs — normalization, planning, validation, calibration and shortlist.
- PaletteSeed.gs — 63 seed palettes.
- PaletteEngine.gs — color calculations, harmony, objective and search.
- Server.gs — optional original Google Apps Script adapter.

The browser uses the embedded copies of the four pure-JS modules in index.html. Editing a separate source module alone does not update the self-contained HTML. Synchronize both copies when changing the algorithm.

## Optional GAS

Create an Apps Script project, copy the five .gs files into it and create an HTML file named Index containing this directory's index.html. Run setup() and authorize spreadsheet access before deploying a web app. This adapter is supplied as source; cloud deployment and saving from the V7 quick-result UI have not been verified. The static site performs its search entirely in the browser and keeps history locally.

## Research and limitations

V7 contains four closed-choice text pages, three color-pair comparison pages, one area comparison page and a final brand-fit rating page. Two minutes is a design target, not a validated duration. The abbreviated questionnaire deliberately omits some original measures and follow-up observations, using missing/skip values rather than invented ratings. It can return no recommendation if data or eligible candidates are insufficient. Search results are provisional, not validated design prescriptions. The mockups are recolorable SVG illustrations, not photographic assets.

This addition is separate from the existing PHP/Python reference discovery project. Existing source files are retained. GitHub Pages publishing, GAS deployment, real participant validation and cloud history synchronization are not implied by this commit.
