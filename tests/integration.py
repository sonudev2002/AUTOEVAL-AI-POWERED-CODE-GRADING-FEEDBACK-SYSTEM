"""Boot the real Flask routes with an in-memory copy of relevant DB.sql tables.
Run from repository root with PYTHONPATH=. No credentials, external services or real users.
"""

import os, sys, re, sqlite3, tempfile, pathlib
from unittest.mock import patch, MagicMock
from contextlib import contextmanager

os.environ.pop("RENDER", None)
os.environ.pop("JUDGE0_URL", None)
os.environ.pop("OPENAI_API_KEY", None)
sys.modules["plagiarism_detector"] = MagicMock()
from backend import db
from backend import desk
from backend import challenges

root = pathlib.Path(__file__).resolve().parents[1]
conn = sqlite3.connect(":memory:")
conn.row_factory = sqlite3.Row
conn.create_function("NOW", 0, lambda: "2026-12-20 10:00:00")
conn.execute("PRAGMA foreign_keys=ON")
for name, body in re.findall(
    r"CREATE TABLE (\w+) \((.*?)\n\);", (root / "DB.sql").read_text(), re.S
):
    body = re.sub(
        r"ENUM\([^)]+\)",
        "TEXT",
        body.replace(
            "INT PRIMARY KEY AUTO_INCREMENT", "INTEGER PRIMARY KEY AUTOINCREMENT"
        ),
    )
    body = body.replace(" ON UPDATE CURRENT_TIMESTAMP", "").replace(
        "UNIQUE KEY unique_user_assignment", "UNIQUE"
    )
    conn.execute("CREATE TABLE " + name + " (" + body + ")")
assert (
    conn.execute(
        "SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name!='sqlite_sequence'"
    ).fetchone()[0]
    == 25
)
conn.executescript("""
INSERT INTO user_profile(first_name,last_name,email,password,role) VALUES
('Dev','Test','student@example.invalid','invalid','student'),('Test','Creator','instructor@example.invalid','invalid','instructor'),
('Operator','Test','admin@example.invalid','invalid','admin');
INSERT INTO difficulty_level VALUES (1,'Easy',5);
INSERT INTO assignment_repository(repo_title,created_by) VALUES ('Arrays',2);
INSERT INTO assignment(title,description,difficulty_level,repository_id,instructor_id,due_date)
VALUES ('Balance','Input: list. Output: first pivot.',1,1,2,'2030-12-31');
INSERT INTO test_cases(assignment_id,input_data,expected_data) VALUES(1,'privateInput','secretExpected');
INSERT INTO example(assignment_id,example_input,example_output,description) VALUES(1,'sample','sample answer','explanation');
""")


class Connection:
    def cursor(self, dictionary=False):
        class Cursor:
            def __init__(self):
                self.c = conn.cursor()

            def execute(self, sql, args=()):
                self.c.execute(sql.replace("%s", "?").replace(" FOR UPDATE", ""), args)

            def executemany(self, sql, args):
                self.c.executemany(sql.replace("%s", "?"), args)

            @property
            def lastrowid(self):
                return self.c.lastrowid

            def fetchall(self):
                return [dict(r) if dictionary else tuple(r) for r in self.c.fetchall()]

            def fetchone(self):
                r = self.c.fetchone()
                return (dict(r) if dictionary else tuple(r)) if r else None

            def __enter__(self):
                return self

            def close(self):
                self.c.close()

            def __exit__(self, *a):
                self.close()

        return Cursor()

    def commit(self):
        conn.commit()

    def close(self):
        pass

    def rollback(self):
        conn.rollback()


db.get_connection = desk.get_connection = Connection
with tempfile.TemporaryDirectory() as tmp:
    os.chdir(tmp)
    challenges.ROOT = tmp
    import app as site
    from backend import user_management as auth

    site.app.testing = True
    client = site.app.test_client()
    assert (
        client.get("/").status_code == 200
        and client.get("/healthz").json["status"] == "ok"
    )
    assert client.get("/api/assignment/1").status_code == 401
    assert client.post("/run", json={}).status_code == 401
    assert (
        client.post(
            "/reset-password",
            json=dict(email="student@example.invalid", password="demo", role="student"),
        ).status_code
        == 403
    )
    with patch.object(auth, "generate_otp", return_value="124680"), patch.object(
        auth, "send_email_otp", return_value=True
    ), patch.object(auth, "send_sms_otp", return_value=False):
        payload = dict(email="new@example.invalid", mobile="1234567890")
        assert client.post("/send-otp", json=payload).status_code == 200
        assert client.post("/verify-otp", json=dict(**payload, otp="124680")).json[
            "valid"
        ]
        assert (
            client.post("/verify-otp", json=dict(**payload, otp="124680")).status_code
            == 401
        )
        assert (
            client.post("/signup", data=dict(**payload, role="admin")).status_code
            == 403
        )
        signup = dict(
            **payload,
            role="student",
            first_name="Test",
            last_name="Learner",
            country="IN",
            password="Example-only-12",
            confirm_password="Example-only-12"
        )
        response = client.post("/signup", data=signup)
        assert response.status_code == 201, response.json
        assert client.post(
            "/login", data=dict(email=signup["email"], password=signup["password"])
        ).json["success"]
        assert client.get("/student_dashboard").status_code == 200

    def role(name, uid):
        with client.session_transaction() as sess:
            sess.clear()
            sess["user"] = dict(role=name, user_id=uid, full_name="Dev Test")

    role("student", 1)

    def space(path):
        r = client.get(path)
        assert r.status_code == 200 and b"/static/desk.js" in r.data, path
        assert b"privateInput" not in r.data and b"secretExpected" not in r.data
        return r

    assert b"Balance" in space("/student_dashboard").data
    assert client.post("/workspace/import", json={}).status_code == 403
    assert client.get("/workspace/source/1").status_code == 404
    assert client.get("/admin/students").status_code == 403
    assert (
        client.post(
            "/submit-code",
            json={"assignment_id": 1, "source_code": "print(3)", "language": "python3"},
        ).status_code
        == 503
    )
    assert conn.execute("SELECT COUNT(*) FROM code_submission").fetchone()[0] == 0
    with patch.object(
        site,
        "get_assignment_details",
        return_value={"instructor_id": 2, "test_cases": [1]},
    ):
        assert "test_cases" not in client.get("/api/assignment/1").json
    from backend import judge
    from backend import code_submission as submissions
    from evaluation_pipeline import EvaluationPipeline
    import evaluation_pipeline as pipeline
    import base64

    def send(*args, **kwargs):
        assert "expected_output" not in kwargs["json"]
        assert base64.b64decode(kwargs["json"]["stdin"]) == b"privateInput"
        reply = MagicMock()
        reply.json.return_value = dict(
            status=dict(id=3),
            time="0.005",
            memory=120,
            stdout=base64.b64encode(b"secretExpected").decode(),
        )
        return reply

    with patch.dict(
        os.environ, dict(JUDGE0_URL="https://grader.invalid", JUDGE0_TOKEN="test")
    ), patch.object(judge.requests, "post", send), patch.object(
        pipeline, "get_connection", Connection
    ), patch.object(
        pipeline.cloudinary.uploader,
        "upload",
        return_value={
            "secure_url": "https://res.cloudinary.com/test/raw/upload/sample.py"
        },
    ), patch.object(
        pipeline, "generate_feedback", return_value="Fixture feedback"
    ), patch.object(
        EvaluationPipeline,
        "run_plagiarism_check",
        return_value={"score": 0, "matches": []},
    ), patch.object(
        submissions, "GradeDistributionManager"
    ), patch.object(
        submissions, "get_assignment_details", return_value={}
    ), patch.object(
        submissions, "get_connection", side_effect=RuntimeError("isolated stats test")
    ), patch(
        "threading.Thread.start"
    ) as thread:
        # Run deterministically in-process for this fixture, never execute submitted code.
        class Pool:
            def __init__(self, **kw):
                pass

            def __enter__(self):
                return self

            def __exit__(self, *a):
                pass

            def map(self, f, items):
                return map(f, items)

        with patch.object(judge, "ThreadPoolExecutor", Pool):
            r = client.post(
                "/submit-code",
                json=dict(assignment_id=1, source_code="print(42)", language="python3"),
            )
            assert r.status_code == 200 and r.json["tests"]["passed"] == 1, r.json
            assert b"secretExpected" not in r.data
            assert (
                conn.execute("SELECT output FROM test_case_result").fetchone()[0]
                == "Passed"
            )
            assert b"Fixture feedback" in space("/student_dashboard").data
            with patch.object(submissions, "get_connection", Connection):
                report = client.get(r.json["report_url"])
                assert (
                    report.status_code == 200 and b"privateInput" not in report.data
                ), report.status_code
    role("instructor", 2)
    space("/instructor_dashboard")
    entry = dict(
        title="Sum",
        description="Add two numbers",
        difficulty=1,
        repository_id=1,
        due_date="2030-01-05",
        examples=[["1 2", "3"]],
        tests=[["0 0", "0"]],
    )
    assert client.post("/workspace/import", json=dict(rows=[entry])).json["rows"] == [
        entry
    ]
    assert (
        client.post("/workspace/import", json=dict(rows=[entry], publish=True)).json[
            "count"
        ]
        == 1
    )
    assert (
        client.post(
            "/workspace/import",
            json=dict(rows=[dict(entry, title="Rollback"), entry], publish=True),
        ).status_code
        == 409
    )
    assert conn.execute("SELECT COUNT(*) FROM assignment").fetchone()[0] == 2
    role("admin", 3)
    space("/admin_dashboard")
    assert not conn.execute("PRAGMA foreign_key_check").fetchall()
    print(
        "PASS: 25-table local schema, Flask roles, hidden cases, OTP, disabled grader, publication rollback and dashboard responses"
    )
