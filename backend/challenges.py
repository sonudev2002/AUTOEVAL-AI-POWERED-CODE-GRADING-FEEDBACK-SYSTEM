"""Short-lived challenges shared by workers in one service instance."""

import hmac
import os
import secrets
import sqlite3
import tempfile
import time
from contextlib import contextmanager
from flask import current_app, session

# The container entry point creates a private directory before workers fork.
ROOT = os.getenv("AE_RUNTIME_DIR") or tempfile.mkdtemp(prefix="autoeval-")


@contextmanager
def store():
    db = sqlite3.connect(os.path.join(ROOT, "challenges.db"), timeout=3)
    try:
        with db:
            db.execute(
                "CREATE TABLE IF NOT EXISTS challenges (id TEXT PRIMARY KEY, email TEXT, purpose TEXT, token TEXT, expires INT, attempts INT, verified INT)"
            )
            db.execute("DELETE FROM challenges WHERE expires <= ?", (int(time.time()),))
            yield db
    finally:
        db.close()


def digest(key, value):
    return hmac.digest(
        current_app.secret_key.encode(), (key + ":" + value).encode(), "sha256"
    ).hex()


def issue(email, purpose, code):
    key = secrets.token_urlsafe(24)
    target = digest("email", email.strip().casefold())
    now = int(time.time())
    with store() as db:
        if db.execute(
            "SELECT COUNT(*) FROM challenges WHERE email=? AND expires>?",
            (target, now + 270),
        ).fetchone()[0]:
            return False
        db.execute(
            "DELETE FROM challenges WHERE email=? AND purpose=?", (target, purpose)
        )
        db.execute(
            "INSERT INTO challenges VALUES(?,?,?,?,?,0,0)",
            (key, target, purpose, digest(key, code), now + 300),
        )
    session["challenge"] = key
    return True


def verify(email, value):
    key = session.get("challenge", "")
    with store() as db:
        row = db.execute(
            "SELECT token FROM challenges WHERE id=? AND email=? AND attempts<5 AND verified=0",
            (key, digest("email", email.strip().casefold())),
        ).fetchone()
        if not row:
            return False
        ok = hmac.compare_digest(row[0], digest(key, str(value)))
        db.execute(
            "UPDATE challenges SET attempts=attempts+1,verified=? WHERE id=?",
            (int(ok), key),
        )
        return ok


def consume(email, purpose):
    with store() as db:
        return (
            db.execute(
                "DELETE FROM challenges WHERE id=? AND email=? AND purpose=? AND verified=1",
                (
                    session.pop("challenge", ""),
                    digest("email", email.strip().casefold()),
                    purpose,
                ),
            ).rowcount
            == 1
        )
