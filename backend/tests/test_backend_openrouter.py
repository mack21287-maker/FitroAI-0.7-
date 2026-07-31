"""Backend tests for FitroAI after OpenRouter migration.

Covers:
- LLM endpoints: /api/support/chat, /api/tutor/chat (simple + med), /api/topics/{id}/explain
- Regression: /api/topics, /api/user/onboard + GET, quiz flow, /api/home/{id}
"""
import os
import time
import uuid
import pytest
import requests

BASE_URL = os.environ["REACT_APP_BACKEND_URL"].rstrip("/") if os.environ.get("REACT_APP_BACKEND_URL") else None
if not BASE_URL:
    # Fallback to reading from frontend .env
    from pathlib import Path
    env_file = Path("/app/frontend/.env")
    for line in env_file.read_text().splitlines():
        if line.startswith("REACT_APP_BACKEND_URL="):
            BASE_URL = line.split("=", 1)[1].strip().rstrip("/")
            break

TIMEOUT = 60  # LLM calls can be slow


@pytest.fixture(scope="module")
def api():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture(scope="module")
def user_id():
    return f"TEST_user_{uuid.uuid4().hex[:8]}"


# ---------- Regression: basics ----------
def test_root(api):
    r = api.get(f"{BASE_URL}/api/", timeout=15)
    assert r.status_code == 200
    assert r.json().get("status") == "ok"


def test_topics_list_has_12(api):
    r = api.get(f"{BASE_URL}/api/topics", timeout=15)
    assert r.status_code == 200
    data = r.json()
    assert isinstance(data, list)
    assert len(data) == 12, f"expected 12 seed topics, got {len(data)}"
    assert all("id" in t and "name" in t for t in data)


def test_onboard_and_get_user(api, user_id):
    payload = {
        "user_id": user_id,
        "level": "student",
        "target_exam": "USMLE",
        "daily_minutes": 30,
        "notifications_opt_in": False,
    }
    r = api.post(f"{BASE_URL}/api/user/onboard", json=payload, timeout=15)
    assert r.status_code == 200, r.text
    assert r.json().get("ok") is True

    g = api.get(f"{BASE_URL}/api/user/{user_id}", timeout=15)
    assert g.status_code == 200
    doc = g.json()
    assert doc["user_id"] == user_id
    assert doc["level"] == "student"
    assert doc["target_exam"] == "USMLE"


def test_quiz_flow(api, user_id):
    # Need a topic id
    topics = api.get(f"{BASE_URL}/api/topics", timeout=15).json()
    tid = topics[0]["id"]
    q = api.get(f"{BASE_URL}/api/quiz/next", params={"user_id": user_id, "topic_id": tid}, timeout=15)
    assert q.status_code == 200, q.text
    item = q.json()
    assert "id" in item and "question" in item and "options" in item
    attempt = api.post(
        f"{BASE_URL}/api/quiz/attempt",
        json={"user_id": user_id, "quiz_item_id": item["id"], "selected_option": 0, "time_taken_ms": 1000},
        timeout=15,
    )
    assert attempt.status_code == 200, attempt.text
    a = attempt.json()
    assert "correct" in a and "correct_option" in a and "new_mastery" in a


def test_home(api, user_id):
    r = api.get(f"{BASE_URL}/api/home/{user_id}", timeout=15)
    assert r.status_code == 200
    data = r.json()
    for k in ("streak_days", "total_hours_this_week", "today_active", "recent_topics"):
        assert k in data


# ---------- LLM endpoints ----------
def test_support_chat(api):
    r = api.post(
        f"{BASE_URL}/api/support/chat",
        json={"session_id": f"TEST_supp_{uuid.uuid4().hex[:6]}", "message": "What is the price of the Pro plan?"},
        timeout=TIMEOUT,
    )
    assert r.status_code == 200, r.text
    reply = r.json().get("reply", "")
    assert isinstance(reply, str) and len(reply) > 10, f"empty/short reply: {reply!r}"
    # Should mention Pro or 29 given the prompt content
    low = reply.lower()
    assert any(k in low for k in ["pro", "29", "twenty", "plan"]), f"reply seems off: {reply!r}"


def test_tutor_chat_simple(api, user_id):
    r = api.post(
        f"{BASE_URL}/api/tutor/chat",
        json={
            "user_id": user_id,
            "session_id": f"TEST_tut_s_{uuid.uuid4().hex[:6]}",
            "message": "Explain preload vs afterload",
            "mode": "simple",
        },
        timeout=TIMEOUT,
    )
    assert r.status_code == 200, r.text
    reply = r.json().get("reply", "")
    assert len(reply) > 30
    # Verify 4-heading simple structure
    for h in ["In plain words", "Why doctors care", "One number to remember", "Check-in"]:
        assert h.lower() in reply.lower(), f"missing heading '{h}' in reply: {reply[:400]}"


def test_tutor_chat_med(api, user_id):
    r = api.post(
        f"{BASE_URL}/api/tutor/chat",
        json={
            "user_id": user_id,
            "session_id": f"TEST_tut_m_{uuid.uuid4().hex[:6]}",
            "message": "Explain the renin-angiotensin-aldosterone system",
            "mode": "med",
        },
        timeout=TIMEOUT,
    )
    assert r.status_code == 200, r.text
    reply = r.json().get("reply", "")
    assert len(reply) > 30
    for h in [
        "Concept in one paragraph",
        "Clinical relevance",
        "High-yield facts",
        "Common pitfalls",
        "Check-in",
    ]:
        assert h.lower() in reply.lower(), f"missing heading '{h}' in reply: {reply[:400]}"


def test_topic_explain_and_cache(api):
    topics = api.get(f"{BASE_URL}/api/topics", timeout=15).json()
    tid = topics[0]["id"]

    t0 = time.time()
    r1 = api.get(f"{BASE_URL}/api/topics/{tid}/explain", timeout=TIMEOUT)
    dt1 = time.time() - t0
    assert r1.status_code == 200, r1.text
    d1 = r1.json()
    for k in ("analogy", "simple", "med_student", "high_yield", "trap", "check_in"):
        assert k in d1, f"missing key {k}"
    assert isinstance(d1["high_yield"], list)
    assert d1["simple"] and d1["med_student"]

    # Second call should be fast (cache) and identical
    t0 = time.time()
    r2 = api.get(f"{BASE_URL}/api/topics/{tid}/explain", timeout=TIMEOUT)
    dt2 = time.time() - t0
    assert r2.status_code == 200
    d2 = r2.json()
    assert d2.get("simple") == d1.get("simple")
    assert d2.get("med_student") == d1.get("med_student")
    # Cache should be substantially faster than first call
    assert dt2 < max(3.0, dt1 / 2), f"cache not faster? first={dt1:.2f}s second={dt2:.2f}s"
