"""Authenticated workspace. No schema migrations or production seed data."""

from contextlib import contextmanager
from flask import session, request, render_template, abort, current_app
from backend.db import get_connection


@contextmanager
def cursor():
    conn = get_connection()
    try:
        with conn.cursor(dictionary=True) as cur:
            yield cur
    finally:
        conn.close()


def dashboard(user):
    uid = user["user_id"]
    with cursor() as cur:

        def rows(query, params=()):
            cur.execute(query, params)
            return [
                {k: str(v) if hasattr(v, "isoformat") else v for k, v in row.items()}
                for row in cur.fetchall()
            ]

        problems = rows(
            """SELECT a.assignment_id AS id,a.title,a.description,a.hint,a.due_date AS due,
            COALESCE(r.repo_title,'General') AS topic,d.difficulty_types AS level,d.marks
            FROM assignment a LEFT JOIN assignment_repository r ON r.repository_id=a.repository_id
            JOIN difficulty_level d ON d.level_id=a.difficulty_level ORDER BY a.due_date,a.title"""
        )
        example_map = {}
        for ex in rows(
            "SELECT assignment_id, example_input AS i, example_output AS o, description AS note FROM example ORDER BY example_id"
        ):
            example_map.setdefault(ex.pop("assignment_id"), []).append(ex)
        for q in problems:
            q["examples"] = example_map.get(q["id"], [])
        history = rows(
            """SELECT s.submission_id AS sid,s.assignment_id AS id,s.language AS lang,s.submitted_on AS stamp,
            e.passed_testcases AS passed,e.total_testcases AS total,e.score,e.grade,e.feedback,
            e.average_execution_time AS seconds,e.memory_usage AS memory,e.cyclomatic_complexity AS complexity
            FROM code_submission s LEFT JOIN code_evaluation e ON s.submission_id=e.submission_id
            WHERE s.user_id=%s ORDER BY s.submitted_on DESC,s.submission_id DESC""",
            (uid,),
        )
        messages = rows(
            "SELECT notification_id AS id,message,created_at,status FROM notification WHERE user_id=%s ORDER BY created_at DESC LIMIT 50",
            (uid,),
        )
        ranking = rows(
            """SELECT s.user_id AS uid,COUNT(DISTINCT s.assignment_id) AS solved
              FROM code_submission s JOIN code_evaluation e ON s.submission_id=e.submission_id
              WHERE e.total_testcases>0 AND e.total_testcases=e.passed_testcases GROUP BY s.user_id
              ORDER BY solved DESC,s.user_id LIMIT 50"""
        )
    for i, row in enumerate(ranking):
        row["name"] = "You" if row.pop("uid") == uid else f"Learner {i+1}"
    return render_template(
        "desk.html",
        data=dict(
            user=dict(
                id=uid,
                name=user.get("full_name") or user["role"].title(),
                role=user["role"],
            ),
            problems=problems,
            history=history,
            messages=messages,
            ranking=ranking,
        ),
    )


def install(app):
    app.add_url_rule("/workspace/source/<int:sid>", view_func=own_source)
    app.add_url_rule("/workspace/import", view_func=import_batch, methods=["POST"])

    @app.before_request
    def modern_view():
        user = session.get("user") or {}
        if (
            request.method != "GET"
            or request.args.get("classic") == "1"
            or not user.get("user_id")
        ):
            return
        if (
            user.get("role") in ("instructor", "admin")
            and request.path == "/" + user["role"] + "_dashboard"
        ):
            try:
                return staff_dash(user)
            except Exception:
                current_app.logger.exception(
                    "Staff workspace unavailable, using original dashboard"
                )
        if (
            request.path == "/student_dashboard"
            and user.get("role") == "student"
            and not request.args.get("repo_id")
        ):
            try:
                return dashboard(user)
            except Exception:
                current_app.logger.exception(
                    "Workspace unavailable, using original dashboard"
                )


def can_manage(user, owner):
    return bool(user.get("user_id")) and (
        user.get("role") == "admin"
        or (user.get("role") == "instructor" and owner == user.get("user_id"))
    )


def own_source(sid):
    from flask import jsonify

    uid = session.get("user", {}).get("user_id")
    if not uid:
        abort(401)
    with cursor() as cur:
        cur.execute(
            "SELECT code_path FROM code_submission WHERE submission_id=%s AND user_id=%s",
            (sid, uid),
        )
        row = cur.fetchone()
    if not row:
        abort(404)
    return jsonify(code=load_source(row["code_path"]))


def load_source(path):
    from pathlib import Path
    from urllib.parse import urlsplit
    import requests

    u = urlsplit(path)
    if (
        u.scheme == "https"
        and u.hostname == "res.cloudinary.com"
        and "/raw/upload/" in u.path
    ):
        r = requests.get(path, allow_redirects=False, timeout=6)
        if r.status_code == 200:
            return r.text[:65536]
    elif not u.scheme:
        folder = (Path(current_app.root_path) / "submitted_codes").resolve()
        file = (folder / Path(path).name).resolve()
        if file.parent == folder and file.is_file():
            return file.read_text(encoding="utf8")[:65536]
    abort(404)


def staff_dash(user):
    from backend.judge import configured
    import os

    admin = user["role"] == "admin"
    with cursor() as cur:
        cur.execute(
            """SELECT a.assignment_id AS id,a.title,a.description,a.hint,a.repository_id,a.difficulty_level,
                 a.due_date AS due, COUNT(DISTINCT s.user_id) AS participants,
                 COUNT(s.submission_id) AS attempts,ROUND(AVG(e.score),1) AS mean_score,
                 MAX(e.plagiarism_score) AS similarity
                 FROM assignment a LEFT JOIN code_submission s ON a.assignment_id=s.assignment_id
                 LEFT JOIN code_evaluation e ON e.submission_id=s.submission_id
                 WHERE %s=1 OR a.instructor_id=%s
                 GROUP BY a.assignment_id,a.title,a.description,a.hint,a.repository_id,a.difficulty_level,a.due_date
                 ORDER BY a.due_date DESC""",
            (int(admin), user["user_id"]),
        )
        work = cur.fetchall()
        for item in work:
            item["due"] = str(item["due"])
        cur.execute(
            "SELECT repository_id AS id, repo_title AS title FROM assignment_repository ORDER BY repo_title"
        )
        repos = cur.fetchall()
        cur.execute("SELECT COUNT(*) AS n FROM user_profile WHERE role='student'")
        n = cur.fetchone()["n"]
        status = {}
        if admin:
            cur.execute("SELECT COUNT(*) AS n FROM reported_issue WHERE status='open'")
            status = dict(
                issues=cur.fetchone()["n"],
                runner=configured(),
                email=all(
                    os.getenv(k) for k in ("EMAIL_PASSWORD_SENDER", "EMAIL_SENDER")
                ),
            )
    return render_template(
        "desk.html",
        data=dict(
            user=dict(
                id=user["user_id"],
                name=user.get("full_name") or user["role"],
                role=user["role"],
            ),
            problems=[],
            history=[],
            messages=[],
            ranking=[],
            work=work,
            repos=repos,
            students=n,
            health=status,
        ),
    )


def validate_batch(rows):
    from datetime import datetime

    if not isinstance(rows, list) or not 1 <= len(rows) <= 100:
        raise ValueError("Provide 1 to 100 assignments.")
    seen = set()
    for row in rows:
        if not isinstance(row, dict):
            raise ValueError("Each assignment must be an object.")
        for k in ("title", "description", "due_date"):
            if not isinstance(row.get(k), str) or not row[k].strip():
                raise ValueError("Missing " + k)
        if len(row["title"]) > 255 or len(row["description"].encode()) > 60000:
            raise ValueError("Shorten the title or description.")
        datetime.strptime(row["due_date"], "%Y-%m-%d")
        if int(row["difficulty"]) not in range(1, 7) or int(row["repository_id"]) < 1:
            raise ValueError("Invalid difficulty or repository.")
        key = (int(row["repository_id"]), row["title"].strip().casefold())
        if key in seen:
            raise ValueError("Duplicate title.")
        seen.add(key)
        for k in ("examples", "tests"):
            group = row.get(k)
            if not isinstance(group, list) or not 1 <= len(group) <= 32:
                raise ValueError("Supply 1 to 32 " + k)
            for pair in group:
                if (
                    not isinstance(pair, list)
                    or len(pair) != 2
                    or any(
                        not isinstance(x, str) or len(x.encode()) > 60000 for x in pair
                    )
                ):
                    raise ValueError("Use input/output string pairs.")
        if set(x[0] for x in row["examples"]) & set(x[0] for x in row["tests"]):
            raise ValueError("Keep public and grading inputs separate.")
    return rows


def import_batch():
    from flask import jsonify
    import csv, json, io

    user = session.get("user", {})
    if user.get("role") not in ("instructor", "admin"):
        abort(403)
    if not request.is_json or (request.content_length or 0) > 2000000:
        abort(400)
    data = request.get_json()
    try:
        if "csv" in data:
            rows = list(csv.DictReader(io.StringIO(data["csv"])))
            for row in rows:
                for key in ("examples", "tests"):
                    row[key] = json.loads(row[key])
        else:
            rows = data["rows"]
        rows = validate_batch(rows)
    except (KeyError, ValueError, TypeError, csv.Error):
        return (
            jsonify(
                error="Check the batch fields, dates, difficulty and distinct sample/test inputs."
            ),
            400,
        )
    if data.get("publish") is not True:
        return jsonify(rows=rows)
    conn = get_connection()
    try:
        conn.autocommit = False
        with conn.cursor() as c:
            for row in rows:
                c.execute(
                    "SELECT repository_id FROM assignment_repository WHERE repository_id=%s FOR UPDATE",
                    (row["repository_id"],),
                )
                if not c.fetchone():
                    raise ValueError("Unknown repository.")
                c.execute(
                    "SELECT assignment_id FROM assignment WHERE repository_id=%s AND title=%s LIMIT 1",
                    (row["repository_id"], row["title"].strip()),
                )
                if c.fetchone():
                    raise ValueError("Title already exists. No changes made.")
                c.execute(
                    """INSERT INTO assignment (title,description,hint,instructor_id,difficulty_level,due_date,repository_id)
                 VALUES (%s,%s,%s,%s,%s,%s,%s)""",
                    (
                        row["title"].strip(),
                        row["description"],
                        row.get("hint", ""),
                        user["user_id"],
                        int(row["difficulty"]),
                        row["due_date"] + " 23:59:59",
                        int(row["repository_id"]),
                    ),
                )
                aid = c.lastrowid
                c.executemany(
                    "INSERT INTO example (assignment_id,example_input,example_output) VALUES (%s,%s,%s)",
                    [(aid, *v) for v in row["examples"]],
                )
                c.executemany(
                    "INSERT INTO test_cases (assignment_id,input_data,expected_data) VALUES (%s,%s,%s)",
                    [(aid, *v) for v in row["tests"]],
                )
        conn.commit()
        return jsonify(count=len(rows))
    except ValueError as exc:
        conn.rollback()
        return jsonify(error=str(exc)), 409
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
