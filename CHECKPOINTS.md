# AutoEval delivery checks

Base d2920c5fe7246e99074a56943e8a80dd00de94bd. Local validation, no production database writes. Each checkpoint parses backend Python and Jinja templates, checks JavaScript syntax and runs applicable regression tests.

- 0 · 98 existing Flask route declarations and 25 schema tables inventoried. Live login differs from main.
- 1 · Shared theme and focus styles. Chromium computed primary color checked.
- 2 · Registration validation, email preference and OTP paste checked in Chromium.
- 3 · Navigation, sidebar collapse and Ctrl K search tested.
- 4 · Student dashboard cards, next question, 105-day heatmap and existing schema queries.
- 5 · Problem search, filter reset, bookmark persistence and random picker.
- 6 · Topic progress, difficulty badges and repository-to-problem navigation.
- 7 · Public examples, hints and assignment tabs exercised.
- 8 · Resizable workspace, language change, focus mode, custom input and CDN failure fallback.
- 9 · Per-account, problem and language draft autosave. Python and Java isolation and reload recovery checked.
- 10 · Judge0 adapter, unavailable-service handling, scoring and language routing tested with mock responses. Live isolated endpoint still required.
- 11 · Student case redaction and instructor ownership policy checks. Submission reports restricted to owner or administrator.
- 12 · Compared public expected vs actual output, accepted panel, timing and scores using browser fixtures.
- 13 · Expandable feedback, code quality and hints. Checked escaped feedback markup. AI service not called.
- 14 · Submission filters, per-user source retrieval, local history and restoration controls. Verified saved code rendering.
- 15 · Activity, difficulty and language breakdowns, recommendations and accuracy checked against submission fixture.
- 16 · Instructor studio, CSV and JSON batch validation, duplicate rejection and local draft persistence.
- 17 · Admin links and configuration labels checked with an unconfigured grader. Health checks use read-only queries.
- 18 · Responsive student screens checked at 360, 816 and 1280 px, including editor and problem cards.
- 19 · TiDB cert verification, reset/signup isolation, rate limit, OTP replay rejection, server session settings, source permissions, theme and keyboard checks.
- 20 · Release checks passed with the 25-table local schema, mocked external services, Chromium and Monaco draft recovery. Python 3.10 dependency resolution passed.
