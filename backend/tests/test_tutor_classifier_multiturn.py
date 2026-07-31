"""Tests for the multi-turn tutor topic classifier bug fix.

Verifies that _classify_tutor_topic runs on EVERY tutor message (not just the
first turn in a session), so /api/home/{user_id}.recent_topics reflects the
most recently asked concept even when the frontend re-uses one session_id
across many questions.
"""
import os
import uuid
import time
import requests
import pytest

def _load_backend_url():
    v = os.environ.get("REACT_APP_BACKEND_URL")
    if v:
        return v.rstrip("/")
    try:
        with open("/app/frontend/.env") as f:
            for line in f:
                if line.startswith("REACT_APP_BACKEND_URL="):
                    return line.split("=", 1)[1].strip().rstrip("/")
    except Exception:
        pass
    raise RuntimeError("REACT_APP_BACKEND_URL not set")


BASE_URL = _load_backend_url()
API = f"{BASE_URL}/api"

TUTOR_TIMEOUT = 120  # each tutor call = main reply + classifier call


@pytest.fixture(scope="module")
def user_id():
    uid = f"TEST_multiturn_{uuid.uuid4().hex[:8]}"
    r = requests.post(f"{API}/user/onboard", json={
        "user_id": uid,
        "level": "student",
        "target_exam": "NEET-PG",
        "daily_minutes": 30,
        "notifications_opt_in": False,
    }, timeout=30)
    assert r.status_code == 200, r.text
    return uid


@pytest.fixture(scope="module")
def session_id():
    return f"sess_{uuid.uuid4().hex[:10]}"


def _tutor(uid, sid, msg):
    r = requests.post(f"{API}/tutor/chat", json={
        "user_id": uid,
        "session_id": sid,
        "message": msg,
        "mode": "med",
    }, timeout=TUTOR_TIMEOUT)
    assert r.status_code == 200, f"tutor failed: {r.status_code} {r.text}"
    body = r.json()
    assert isinstance(body.get("reply"), str) and len(body["reply"]) > 0
    return body


def _home(uid, limit=10):
    r = requests.get(f"{API}/home/{uid}", params={"limit": limit}, timeout=30)
    assert r.status_code == 200, r.text
    return r.json()


# ---------- Regression: first-turn classification still works ----------
def test_single_tutor_question_creates_topic_row(user_id, session_id):
    _tutor(user_id, session_id, "Explain insulin resistance in type 2 diabetes")
    time.sleep(1)
    home = _home(user_id)
    topics = home["recent_topics"]
    assert len(topics) >= 1, f"expected at least 1 recent topic, got {topics}"
    latest = topics[0]
    assert latest["source"] == "tutor"
    assert latest["id"].startswith("tutor:")
    assert latest["name"], "topic name should not be empty"


# ---------- THE BUG FIX: 3 different questions in same session ----------
def test_three_different_topics_same_session_all_logged(user_id, session_id):
    # session_id already had insulin resistance from previous test.
    # Add two more distinct medical topics on the SAME session_id.
    _tutor(user_id, session_id, "Explain the Krebs cycle in cellular respiration")
    time.sleep(1)
    _tutor(user_id, session_id, "Explain the RAAS system and how it regulates blood pressure")
    time.sleep(1)

    home = _home(user_id, limit=10)
    topics = home["recent_topics"]
    tutor_topics = [t for t in topics if t["source"] == "tutor"]
    assert len(tutor_topics) >= 3, (
        f"BUG: expected >=3 distinct tutor topic rows in same session, "
        f"got {len(tutor_topics)}: {tutor_topics}"
    )
    ids = [t["id"] for t in tutor_topics]
    assert len(set(ids)) >= 3, f"expected 3 unique topic ids, got {ids}"

    # Latest one (RAAS) should be first
    names_lower = " ".join(t["name"].lower() for t in tutor_topics[:3])
    # Best-effort: RAAS should appear in the most recent entry
    assert "raas" in tutor_topics[0]["name"].lower() or \
           "renin" in tutor_topics[0]["name"].lower() or \
           "angiotensin" in tutor_topics[0]["name"].lower() or \
           "blood pressure" in tutor_topics[0]["name"].lower(), \
           f"latest topic should be RAAS-related, got: {tutor_topics[0]}"


# ---------- Dedup: asking same concept twice bumps open_count ----------
def test_same_concept_twice_dedupes():
    uid = f"TEST_dedup_{uuid.uuid4().hex[:8]}"
    sid = f"sess_{uuid.uuid4().hex[:10]}"
    requests.post(f"{API}/user/onboard", json={
        "user_id": uid, "level": "student", "target_exam": "NEET-PG",
        "daily_minutes": 30, "notifications_opt_in": False,
    }, timeout=30)

    _tutor(uid, sid, "Explain the Krebs cycle in cellular respiration")
    time.sleep(1)
    _tutor(uid, sid, "Explain the Krebs cycle again please")
    time.sleep(1)

    home = _home(uid, limit=10)
    tutor_rows = [t for t in home["recent_topics"] if t["source"] == "tutor"]
    # Find krebs row
    krebs = [t for t in tutor_rows if "kreb" in t["name"].lower() or "citric" in t["name"].lower()]
    assert len(krebs) >= 1, f"no Krebs row found: {tutor_rows}"
    # Should dedupe into ONE row with open_count >= 2 (best case).
    # Classifier may produce slightly different names; require at least one
    # krebs-like row with open_count >= 2 OR only one krebs row total.
    max_count = max(t.get("open_count", 1) for t in krebs)
    assert max_count >= 2 or len(krebs) == 1, (
        f"dedup failed: expected open_count>=2 or single row, "
        f"got {len(krebs)} krebs rows: {krebs}"
    )


# ---------- Non-topic (greeting) should NOT create topic row ----------
def test_greeting_does_not_create_topic_row():
    uid = f"TEST_greet_{uuid.uuid4().hex[:8]}"
    sid = f"sess_{uuid.uuid4().hex[:10]}"
    requests.post(f"{API}/user/onboard", json={
        "user_id": uid, "level": "student", "target_exam": "NEET-PG",
        "daily_minutes": 30, "notifications_opt_in": False,
    }, timeout=30)

    _tutor(uid, sid, "hello there")
    time.sleep(1)

    home = _home(uid)
    assert home["recent_topics"] == [] or all(
        t["source"] != "tutor" for t in home["recent_topics"]
    ), f"greeting created a tutor topic row: {home['recent_topics']}"

    # But day should be marked active in progress summary
    r = requests.get(f"{API}/progress/{uid}/summary", timeout=30)
    assert r.status_code == 200
    summary = r.json()
    assert summary["today_active"] is True, f"day should be active: {summary}"


# ---------- Existing endpoints regression ----------
def test_topics_list_has_12():
    r = requests.get(f"{API}/topics", timeout=30)
    assert r.status_code == 200
    topics = r.json()
    assert len(topics) >= 12, f"expected >=12 topics, got {len(topics)}"


def test_topic_explain_returns_json():
    r = requests.get(f"{API}/topics", timeout=30)
    topics = r.json()
    tid = topics[0]["id"]
    r = requests.get(f"{API}/topics/{tid}/explain", timeout=TUTOR_TIMEOUT)
    assert r.status_code == 200, r.text
    body = r.json()
    # Should be structured (dict with content) not just a string
    assert isinstance(body, dict), f"expected dict, got {type(body)}: {body}"


def test_support_chat_gpt():
    r = requests.post(f"{API}/support/chat", json={
        "session_id": f"sess_{uuid.uuid4().hex[:8]}",
        "message": "How do I reset my study streak?",
    }, timeout=TUTOR_TIMEOUT)
    assert r.status_code == 200, r.text
    body = r.json()
    assert isinstance(body.get("reply"), str) and len(body["reply"]) > 0


def test_quiz_next_and_attempt():
    uid = f"TEST_quiz_{uuid.uuid4().hex[:8]}"
    requests.post(f"{API}/user/onboard", json={
        "user_id": uid, "level": "student", "target_exam": "NEET-PG",
        "daily_minutes": 30, "notifications_opt_in": False,
    }, timeout=30)
    r = requests.get(f"{API}/quiz/next", params={"user_id": uid}, timeout=30)
    assert r.status_code == 200, r.text
    item = r.json()
    assert "id" in item and "options" in item

    # Submit an attempt
    r = requests.post(f"{API}/quiz/attempt", json={
        "user_id": uid,
        "quiz_item_id": item["id"],
        "selected_option": 0,
        "time_taken_ms": 10000,
    }, timeout=30)
    assert r.status_code == 200, r.text
