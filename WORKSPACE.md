# AutoEval workspace release

Deploy the Dockerfile with the existing Render environment. No migrations or imports are required. Keep the original database and SMTP settings. Use a persistent private FLASK_SECRET_KEY for sessions across restarts. OTP challenges expire on redeploy and are shared within one container only.

The new dashboard supports the classic view by adding `?classic=1` to the dashboard URL. Bookmarks and drafts are stored per user in the current browser. Clear local data on shared computers when finished.

## Grading

Set JUDGE0_URL to your approved private Judge0 CE HTTPS base URL and JUDGE0_TOKEN to its X-Auth-Token secret in Render. The instance must support wait=true and disabled network access. Check language IDs in backend/judge.py against your instance. Code and individual case inputs are sent to this service. Do not use a public endpoint with private assignments. Without this integration Run and Submit report unavailable and no simulated grade is written.

## Verification

Check /healthz for workspace 2026.12.20 and sign in with a test account. Check dashboard, example runs and a known submission before opening a graded assignment. If necessary redeploy the previous successful Render build.

Local tests require Python dependencies, Playwright, Chromium and Node. Use an isolated test environment. From the repository root run

    PYTHONPATH=. python tests/integration.py
    PYTHONPATH=. CHROMIUM_BIN=/path/to/chromium MONACO_DIR=/path/to/monaco-editor/min/vs python tests/workbench.py 20

Use Monaco 0.44.0 for the offline editor check. Integration fixtures use a local SQLite copy of the schema with synthetic rows. External grading, mail and AI are not verified by these tests.
