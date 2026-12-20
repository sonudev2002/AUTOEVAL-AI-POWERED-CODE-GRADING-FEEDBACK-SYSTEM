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
            return [{k: str(v) if hasattr(v,"isoformat") else v for k,v in row.items()} for row in cur.fetchall()]
        problems = rows("""SELECT a.assignment_id AS id,a.title,a.description,a.hint,a.due_date AS due,
            COALESCE(r.repo_title,'General') AS topic,d.difficulty_types AS level,d.marks
            FROM assignment a LEFT JOIN assignment_repository r ON r.repository_id=a.repository_id
            JOIN difficulty_level d ON d.level_id=a.difficulty_level ORDER BY a.due_date,a.title""")
        example_map = {}
        for ex in rows("SELECT assignment_id, example_input AS i, example_output AS o, description AS note FROM example ORDER BY example_id"):
            example_map.setdefault(ex.pop("assignment_id"), []).append(ex)
        for q in problems:
            q["examples"]=example_map.get(q["id"],[])
        history=rows("""SELECT s.submission_id AS sid,s.assignment_id AS id,s.language AS lang,s.submitted_on AS stamp,
            e.passed_testcases AS passed,e.total_testcases AS total,e.score,e.grade,e.feedback,
            e.average_execution_time AS seconds,e.memory_usage AS memory,e.cyclomatic_complexity AS complexity
            FROM code_submission s LEFT JOIN code_evaluation e ON s.submission_id=e.submission_id
            WHERE s.user_id=%s ORDER BY s.submitted_on DESC,s.submission_id DESC""",(uid,))
        messages=rows("SELECT notification_id AS id,message,created_at,status FROM notification WHERE user_id=%s ORDER BY created_at DESC LIMIT 50",(uid,))
        ranking=rows("""SELECT s.user_id AS uid,COUNT(DISTINCT s.assignment_id) AS solved
              FROM code_submission s JOIN code_evaluation e ON s.submission_id=e.submission_id
              WHERE e.total_testcases>0 AND e.total_testcases=e.passed_testcases GROUP BY s.user_id
              ORDER BY solved DESC,s.user_id LIMIT 50""")
    for i,row in enumerate(ranking):
        row["name"]="You" if row.pop("uid")==uid else f"Learner {i+1}"
    return render_template("desk.html", data=dict(user=dict(id=uid,name=user.get("full_name") or user["role"].title(),role=user["role"]),
                           problems=problems,history=history,messages=messages,ranking=ranking))

def install(app):
    app.add_url_rule("/workspace/source/<int:sid>",view_func=own_source)
    @app.before_request
    def modern_view():
        user=session.get("user") or {}
        if request.method!="GET" or request.args.get("classic")=="1" or not user.get("user_id"):
            return
        if request.path=="/student_dashboard" and user.get("role")=="student" and not request.args.get("repo_id"):
            try:
                return dashboard(user)
            except Exception:
                current_app.logger.exception("Workspace unavailable, using original dashboard")

def can_manage(user,owner):
    return bool(user.get("user_id")) and (user.get("role")=="admin" or
        (user.get("role")=="instructor" and owner==user.get("user_id")))

def own_source(sid):
    from flask import jsonify
    uid=session.get("user",{}).get("user_id")
    if not uid:
        abort(401)
    with cursor() as cur:
        cur.execute("SELECT code_path FROM code_submission WHERE submission_id=%s AND user_id=%s",(sid,uid))
        row=cur.fetchone()
    if not row:
        abort(404)
    return jsonify(code=load_source(row["code_path"]))

def load_source(path):
    from pathlib import Path
    from urllib.parse import urlsplit
    import requests
    u=urlsplit(path)
    if u.scheme=="https" and u.hostname=="res.cloudinary.com" and "/raw/upload/" in u.path:
        r=requests.get(path,allow_redirects=False,timeout=6)
        if r.status_code==200:
            return r.text[:65536]
    elif not u.scheme:
        folder=(Path(current_app.root_path)/"submitted_codes").resolve()
        file=(folder/Path(path).name).resolve()
        if file.parent==folder and file.is_file():
            return file.read_text(encoding="utf8")[:65536]
    abort(404)
