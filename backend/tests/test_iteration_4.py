"""
Iteration 4 regression tests:
- /api/support/chat (GPT-5.2) — powers the new /support screen
- /api/tutor/chat (Claude Sonnet 4.5) simple + med modes
- /api/topics returns 12
- /api/user/onboard + /api/home + /api/progress flow
"""
import os
import uuid
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
API = f"{BASE_URL}/api"

TIMEOUT = 60


@pytest.fixture(scope="module")
def s():
    sess = requests.Session()
    sess.headers.update({"Content-Type": "application/json"})
    return sess


@pytest.fixture(scope="module")
def user_id(s):
    uid = f"TEST_iter4_{uuid.uuid4().hex[:8]}"
    r = s.post(f"{API}/user/onboard", json={
        "user_id": uid, "level": "student", "target_exam": "USMLE Step 1",
        "daily_minutes": 30, "notifications_opt_in": False,
    }, timeout=TIMEOUT)
    assert r.status_code == 200, r.text
    return uid


# ---------- /api/topics ----------
def test_topics_returns_12(s):
    r = s.get(f"{API}/topics", timeout=TIMEOUT)
    assert r.status_code == 200
    data = r.json()
    assert isinstance(data, list)
    assert len(data) >= 12, f"expected >=12 topics, got {len(data)}"
    assert "id" in data[0] and ("name" in data[0] or "title" in data[0])


# ---------- /api/user/onboard + /api/home + /api/progress ----------
def test_user_get(s, user_id):
    r = s.get(f"{API}/user/{user_id}", timeout=TIMEOUT)
    assert r.status_code == 200
    assert r.json()["user_id"] == user_id


def test_home_endpoint(s, user_id):
    r = s.get(f"{API}/home/{user_id}", timeout=TIMEOUT)
    assert r.status_code == 200, r.text
    d = r.json()
    # sanity — home returns dict with expected keys
    assert isinstance(d, dict)
    assert "recent_topics" in d or "topics" in d or "streak" in d or len(d) > 0


def test_progress_endpoint(s, user_id):
    r = s.get(f"{API}/progress/{user_id}", timeout=TIMEOUT)
    assert r.status_code == 200
    assert isinstance(r.json(), dict)


# ---------- /api/support/chat (GPT-5.2) ----------
def test_support_chat_pricing(s):
    """KEY test: powers the new in-app Support screen at /support."""
    sid = f"TEST_support_{uuid.uuid4().hex[:6]}"
    r = s.post(f"{API}/support/chat", json={
        "session_id": sid,
        "message": "What plans do you offer?",
    }, timeout=TIMEOUT)
    assert r.status_code == 200, r.text
    reply = r.json().get("reply", "")
    assert isinstance(reply, str) and len(reply) > 20, f"empty/short reply: {reply!r}"
    low = reply.lower()
    # Expected to mention pricing — $15 Essential and $29 Pro
    mentions_pricing = ("15" in reply or "29" in reply or "essential" in low or "pro" in low or "plan" in low)
    assert mentions_pricing, f"support reply doesn't mention pricing/plans: {reply!r}"


def test_support_chat_general_product(s):
    sid = f"TEST_support_{uuid.uuid4().hex[:6]}"
    r = s.post(f"{API}/support/chat", json={
        "session_id": sid,
        "message": "What is Fitro and who is it for?",
    }, timeout=TIMEOUT)
    assert r.status_code == 200
    reply = r.json().get("reply", "")
    assert len(reply) > 30


# ---------- /api/tutor/chat (Claude) ----------
def test_tutor_chat_simple(s, user_id):
    sid = f"TEST_tutor_{uuid.uuid4().hex[:6]}"
    r = s.post(f"{API}/tutor/chat", json={
        "user_id": user_id,
        "session_id": sid,
        "message": "Explain the Krebs cycle in simple terms",
        "mode": "simple",
    }, timeout=TIMEOUT)
    assert r.status_code == 200, r.text
    reply = r.json().get("reply", "")
    assert len(reply) > 40


def test_tutor_chat_med(s, user_id):
    sid = f"TEST_tutor_{uuid.uuid4().hex[:6]}"
    r = s.post(f"{API}/tutor/chat", json={
        "user_id": user_id,
        "session_id": sid,
        "message": "Explain the RAAS pathway",
        "mode": "med",
    }, timeout=TIMEOUT)
    assert r.status_code == 200, r.text
    reply = r.json().get("reply", "")
    assert len(reply) > 40
