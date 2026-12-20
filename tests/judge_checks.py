import os, base64
from unittest.mock import patch, MagicMock
from backend import judge


def run_checks():
    cases = [
        dict(testcase_id=1, input_data="4", expected_data="16"),
        dict(testcase_id=2, input_data="6", expected_data="36"),
    ]
    with patch.dict(os.environ, {"JUDGE0_URL": ""}):
        try:
            judge.grade("a", "cpp", cases)
        except judge.Unavailable:
            pass
        else:
            raise AssertionError()

    def fake(url, **kw):
        job = kw["json"]
        assert not job["enable_network"] and "expected_output" not in job
        response = MagicMock()
        response.json.return_value = {
            "status": {"id": 3},
            "stdout": base64.b64encode(b"16\n").decode(),
            "time": "0.01",
            "memory": 25,
        }
        return response

    with patch.dict(
        os.environ, dict(JUDGE0_URL="https://isolated.invalid", JUDGE0_TOKEN="test")
    ), patch.object(judge.requests, "post", fake):
        summary, rows = judge.grade("code", "python3", cases)
        assert (
            summary["passed"] == 1
            and summary["failed"] == 1
            and rows[1][1] == "Wrong answer"
        )
        assert "36" not in str(summary)
        for lang in judge.IDS:
            assert judge.grade("code", lang, cases[:1])[0]["state"] == "Accepted"
