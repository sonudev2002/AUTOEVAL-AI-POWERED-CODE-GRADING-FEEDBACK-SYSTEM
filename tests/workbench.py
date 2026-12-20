"""Offline smoke checks; no cloud credentials required."""

import sys, pathlib, os
from flask import Flask, render_template, session
from playwright.sync_api import sync_playwright

root = pathlib.Path(__file__).resolve().parents[1]
phase = int(sys.argv[1]) if len(sys.argv) > 1 else 20
app = Flask("test", root_path=str(root), template_folder="frontend/templates")
app.secret_key = "fixture"
for endpoint in ["index", "about", "contact", "privacy", "login"]:
    app.add_url_rule("/" + endpoint, endpoint, lambda: "")
with sync_playwright() as p:
    b = p.chromium.launch(
        executable_path=os.getenv("CHROMIUM_BIN", "/usr/bin/chromium"),
        args=["--no-sandbox"],
    )
    page = b.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.set_content('<button class="primary">Test</button>')
    page.add_style_tag(path=str(root / "static/desk.css"))
    page.mouse.move(300, 300)
    page.wait_for_timeout(220)
    print(page.locator("button").evaluate("b=>getComputedStyle(b).backgroundColor"))
    assert (
        page.locator("button").evaluate("b=>getComputedStyle(b).backgroundColor")
        == "rgb(79, 70, 229)"
    )
    if phase >= 2:
        page.set_default_timeout(2200)

        def route(r):
            path = r.request.url.split("?")[0].split("https://ae.test/")[-1]
            if path.startswith("static/") and (root / path).is_file():
                r.fulfill(path=str(root / path))
            elif path == "":
                r.fulfill(body=html, content_type="text/html")
            else:
                r.abort()

        page.route("**/*", route)
        with app.test_request_context("/"):
            html = render_template("index.html")
        page.goto("https://ae.test/")
        page.locator('button:has-text("Create an account")').first.click()
        page.locator("#register-password").fill("Test-Long-123")
        assert page.locator("meter").evaluate("n=>n.value") == 4
        page.fill("#register-first_name", "Ada")
        page.fill("#register-last_name", "Test")
        page.fill("#register-email", "fixture@example.invalid")
        page.fill("#register-mobile", "1234567890")
        page.fill("#confirm_password", "Test-Long-123")
        page.click('#signup-form button:text("Continue")')
        assert page.is_visible("#register-country")
        page.evaluate("setSignupStep('otp_sent')")
        page.locator("#otp").fill("12 34 56")
        assert page.locator("#otp").input_value() == "123456"
        assert not errors, errors
    if phase >= 3:
        data = dict(
            user=dict(id=1, name="Ada", role="student"),
            problems=[
                dict(
                    id=7,
                    title="Balance index",
                    topic="Arrays",
                    level="Easy",
                    marks=5,
                    due="2030-12-31",
                    description="Find the pivot. Input: n integers. Output: An index.",
                    hint="Try prefixes.",
                    examples=[dict(i="2 1 2", o="-1", note="No pivot")],
                )
            ],
            history=[],
            messages=[],
            ranking=[],
        )

        def load():
            global html
            with app.test_request_context("/"):
                html = render_template("desk.html", data=data)
            page.goto("https://ae.test/")
            page.reload()

        load()
        page.keyboard.press("Control+k")
        page.fill("#lookup", "Balance")
        assert page.locator("#matches").inner_text().endswith("Balance index")
        page.keyboard.press("Escape")
        page.click("#collapse")
        assert page.locator("body.compact").count()
        page.click("#collapse")
        assert not errors, errors
    if phase >= 4:
        assert (
            page.locator(".stats section").count() == 4
            and page.locator(".heat i").count() == 105
        )
        assert page.locator(".hero a").get_attribute("href") == "#solve/7"

    def visit(key, selector):
        page.evaluate("key=>location.hash=key", key)
        page.wait_for_selector(selector)

    if phase >= 5:
        visit("problems", "#query")
        page.fill("#query", "missing")
        assert not page.locator("tbody tr").count()
        page.click("#clear")
        page.click("[data-save]")
        page.reload()
        assert page.locator("[data-save]").get_attribute("aria-pressed") == "true"
    if phase >= 6:
        visit("topics", ".grid progress")
        assert page.locator(".grid progress").get_attribute("max") == "1"
        page.click(".grid a.spread")
        page.wait_for_selector("#topic")
        assert page.input_value("#topic") == "Arrays"
    if phase >= 7:
        visit("solve/7", "#reading")
        page.click('#tabs button:text("Hints")')
        page.click("summary")
        assert page.locator("#detail").inner_text().endswith("Try prefixes.")
        page.click('#tabs button:text("Examples")')
        assert page.locator("#detail pre").count() == 2
    if phase >= 8:
        page.select_option("#lang", "cpp")
        assert "#include" in page.input_value("#fallback")
        page.click("#focus")
        assert page.locator("body.focus").count()
        page.click("#focus")
        page.click("#custom")
        page.fill("#stdin", "5 6")
        page.select_option("#lang", "python3")
        assert not errors, errors
    if phase >= 9:
        page.fill("#fallback", "print(42)")
        page.select_option("#lang", "java")
        page.fill("#fallback", "class Main {}")
        page.select_option("#lang", "python3")
        assert page.input_value("#fallback") == "print(42)"
        page.reload()
        assert page.input_value("#fallback") == "print(42)"
        assert not errors, errors
    if phase >= 10:
        from judge_checks import run_checks

        run_checks()
    if phase >= 11:
        from backend.desk import can_manage

        for role, who, allowed in [
            ("student", 1, False),
            ("instructor", 2, False),
            ("admin", 2, True),
            ("instructor", 1, True),
        ]:
            assert can_manage(dict(role=role, user_id=who), 1) == allowed
        assert not can_manage({}, None)
        assert "expected_data" not in html and "test_cases" not in html
    if phase >= 12:
        page.route(
            "**/run",
            lambda r: r.fulfill(json=[dict(stdout="7", state="Completed", stderr="")]),
        )
        page.route(
            "**/submit-code",
            lambda r: r.fulfill(
                json=dict(
                    submission_id=19,
                    grade="A",
                    score=94,
                    feedback="Correct <sample>",
                    complexity=2,
                    tests=dict(
                        total=8,
                        passed=8,
                        state="Accepted",
                        avg_time=0.01,
                        memory_usage=99,
                    ),
                )
            ),
        )
        page.click("#run")
        page.wait_for_selector("text=Wrong answer")
        page.click("#submit")
        page.wait_for_selector("text=8 / 8 passed")
        assert "94.0%" in page.inner_text("#log")
    if phase >= 13:
        assert (
            "Correct <sample>" in page.inner_text("#log")
            and not page.locator("sample").count()
        )
        assert page.locator("#log details").count() == 4
    if phase >= 14:
        visit("history", "#filter")
        page.click("[data-view]")
        assert "print(42)" in page.inner_text("#v19")
        page.fill("#filter", "missing")
        assert not page.locator("[data-view]").count()
        page.fill("#filter", "python")
        assert page.locator("[data-view]").count()
    if phase >= 15:
        visit("analytics", ".grid .heat")
        assert "100%" in page.inner_text(".stats") and "python3" in page.inner_text(
            ".grid"
        )
        assert not errors, errors
    if phase >= 16:
        from backend.desk import validate_batch

        data.update(work=[], repos=[dict(id=1, title="Arrays")], students=2, health={})
        data["user"]["role"] = "instructor"
        load()
        import json

        rows = json.loads(page.get_attribute("#draft", "placeholder"))
        assert validate_batch(rows)
        try:
            validate_batch(rows + rows)
        except ValueError:
            pass
        else:
            raise AssertionError("duplicate accepted")
        page.fill("#draft", "draft")
        page.reload()
        assert page.input_value("#draft") == "draft"
        assert page.is_disabled("#publish")
    if phase >= 17:
        data.update(health=dict(issues=2, runner=False, email=True))
        data["user"]["role"] = "admin"
        load()
        assert "2 open issues" in page.inner_text("#adminTools")
        assert "Setup required" in page.inner_text("#adminTools")
        assert not errors, errors
    if phase >= 18:
        for width in (360, 816, 1280):
            page.set_viewport_size({"width": width, "height": 820})
            data["user"]["role"] = "student"
            load()
            for key, sel in [
                ("home", ".hero"),
                ("problems", "#query"),
                ("topics", ".grid progress"),
                ("solve/7", "#coding"),
            ]:
                visit(key, sel)
                assert page.evaluate(
                    "document.documentElement.scrollWidth<=innerWidth"
                ), (width, key, page.evaluate("document.documentElement.scrollWidth"))
                if os.getenv("AE_SHOTS") and width in (360, 1280):
                    page.screenshot(
                        path="/tmp/" + key.split("/")[0] + str(width) + ".png"
                    )
        assert not errors, errors
    if phase >= 19:
        from backend import challenges
        from tempfile import TemporaryDirectory

        with app.test_request_context("/"), TemporaryDirectory() as td:
            challenges.ROOT = td
            addr = "test@example.invalid"
            assert challenges.issue(addr, "signup", "123456")
            assert not challenges.issue(addr, "signup", "654321")
            assert not challenges.verify(addr, "000000")
            assert challenges.verify(addr, "123456")
            assert not challenges.consume(addr, "reset")
            assert challenges.issue("b@example.invalid", "reset", "654321")
            assert challenges.verify("b@example.invalid", "654321")
            assert challenges.consume("b@example.invalid", "reset")
            assert not challenges.consume("b@example.invalid", "reset")
            assert challenges.issue("c@example.invalid", "signup", "123456")
            assert challenges.verify("c@example.invalid", "123456")
            assert challenges.consume("c@example.invalid", "signup")
        assert page.get_by_role("button", name="Change theme").count() == 1
        page.click("#mode")
        assert page.locator("html").get_attribute("data-theme") == "dark"
        assert not errors, errors
    if phase >= 20 and os.getenv("MONACO_DIR"):
        folder = pathlib.Path(os.environ["MONACO_DIR"])

        def library(r):
            file = folder / r.request.url.split("/min/vs/")[-1].split("?")[0]
            if file.is_file():
                r.fulfill(path=str(file), headers={"Access-Control-Allow-Origin": "*"})
            else:
                r.abort()

        page.route(
            "https://cdn.jsdelivr.net/npm/monaco-editor@0.44.0/min/vs/**", library
        )
        data["user"]["role"] = "student"
        load()
        visit("solve/7", "#coding")
        page.wait_for_selector(".monaco-editor", timeout=12000)
        assert page.evaluate("monaco.editor.getModels()[0].getValue()") == "print(42)"
        page.evaluate('monaco.editor.getModels()[0].setValue("print(2026)")')
        page.reload()
        page.wait_for_selector(".monaco-editor", timeout=12000)
        assert page.evaluate("monaco.editor.getModels()[0].getValue()") == "print(2026)"
        print("PASS: Monaco loaded and draft recovered after refresh")
