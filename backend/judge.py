"""Server-side adapter for an operator-configured, isolated Judge0 CE instance.
Never run user programs in the Flask process or trust scores sent by a client.
"""

import os
import base64
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urlsplit
import requests

IDS = {"python": 71, "python3": 71, "cpp": 54, "c": 50, "java": 62}


class Unavailable(Exception):
    pass


def configured():
    url = urlsplit(os.getenv("JUDGE0_URL", ""))
    return bool(
        url.scheme == "https"
        and url.hostname
        and not url.username
        and not url.query
        and not url.fragment
        and os.getenv("JUDGE0_TOKEN")
    )


def validate(code, lang, inputs):
    if (
        not isinstance(lang, str)
        or lang not in IDS
        or not isinstance(code, str)
        or not code.strip()
        or len(code.encode()) > 65536
    ):
        raise ValueError("Choose a supported language and enter up to 64 KiB of code.")
    if (
        not isinstance(inputs, list)
        or not 1 <= len(inputs) <= 32
        or any(not isinstance(s, str) or len(s.encode()) > 65536 for s in inputs)
    ):
        raise ValueError("Supply 1 to 32 test inputs of up to 64 KiB each.")


def run(code, lang, inputs):
    validate(code, lang, inputs)
    if not configured():
        raise Unavailable(
            "The isolated grader is not connected. No grade was recorded."
        )

    def encode(s):
        return base64.b64encode(s.encode()).decode()

    def one(stdin):
        try:
            res = requests.post(
                os.environ["JUDGE0_URL"].rstrip("/") + "/submissions",
                params={"base64_encoded": "true", "wait": "true"},
                headers={"X-Auth-Token": os.environ["JUDGE0_TOKEN"]},
                json={
                    "source_code": encode(code),
                    "language_id": IDS[lang],
                    "stdin": encode(stdin),
                    "cpu_time_limit": 2,
                    "wall_time_limit": 5,
                    "memory_limit": 262144,
                    "enable_network": False,
                    "max_file_size": 256,
                },
                timeout=(3, 12),
                allow_redirects=False,
            )
            res.raise_for_status()
            payload = res.json()
            status = payload["status"]["id"]
            if status not in (3, 5, 6, 7, 8, 9, 10, 11, 12, 14):
                raise Unavailable("Grading service unavailable. Try again later.")

            def read(k):
                return base64.b64decode(payload.get(k) or "").decode("utf8", "replace")

            output = read("stdout")
            if len(output) > 65536:
                status = 8
            return dict(
                stdout=output[:65536],
                stderr=(read("compile_output") or read("stderr"))[:4000],
                state={
                    3: "Completed",
                    5: "Time limit exceeded",
                    6: "Compilation error",
                    8: "Output limit exceeded",
                }.get(status, "Runtime error"),
                seconds=float(payload.get("time") or 0),
                memory=int(payload.get("memory") or 0),
            )
        except (requests.RequestException, KeyError, TypeError, ValueError) as exc:
            raise Unavailable(
                "Grader did not return a completed run. Please retry."
            ) from exc

    with ThreadPoolExecutor(max_workers=4) as pool:
        return list(pool.map(one, inputs))


def grade(code, lang, cases):
    if not cases:
        raise Unavailable("This problem has no grading cases yet.")
    outcomes = run(code, lang, [c["input_data"] for c in cases])
    rows = []
    for case, result in zip(cases, outcomes):
        state = result["state"]
        if state == "Completed":
            state = (
                "Passed"
                if result["stdout"].strip() == case["expected_data"].strip()
                else "Wrong answer"
            )
        rows.append(
            (case["testcase_id"], state, int(state == "Passed"), result["seconds"])
        )
    n = len(rows)
    hits = sum(r[2] for r in rows)
    status = next(
        (r[1] for r in rows if r[1] not in ("Passed", "Wrong answer")),
        "Accepted" if hits == n else "Partially accepted" if hits else "Wrong answer",
    )
    return (
        dict(
            total=n,
            passed=hits,
            failed=n - hits,
            avg_time=sum(r[-1] for r in rows) / n,
            memory_usage=max(r["memory"] for r in outcomes),
            state=status,
        ),
        rows,
    )
