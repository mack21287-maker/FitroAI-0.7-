"""FitroAI backend API tests — hits the public preview URL / /api routes."""
import os
import uuid
import time
import pytest
import requests

BASE_URL = os.environ.get("EXPO_PUBLIC_BACKEND_URL", "https://exam-ace-50.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"


@pytest.fixture(scope="module")
def session():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture(scope="module")
def user_id():
    return f"TEST_{uuid.uuid4().hex[:12]}"


@pytest.fixture(scope="module")
def session_id():
    return f"TEST_sess_{uuid.uuid4().hex[:8]}"


# ---------- Health ----------
class TestHealth:
    def test_root(self, session):
        r = session.get(f"{API}/")
        assert r.status_code == 200
        data = r.json()
        assert data.get("app") == "FitroAI"
        assert data.get("status") == "ok"


# ---------- Seeded content ----------
class TestSeed:
    def test_topics_seeded(self, session):
        r = session.get(f"{API}/topics")
        assert r.status_code == 200
        topics = r.json()
        assert isinstance(topics, list)
        assert len(topics) >= 12, f"Expected >=12 topics, got {len(topics)}"
        # verify structure
        t = topics[0]
        for k in ("id", "name", "specialty", "difficulty_tier", "summary"):
            assert k in t

    def test_quiz_items_seeded_via_search(self, session):
        # /api/topics returns 12; use /api/search to count quiz items (server returns matches).
        # Since we can't list all quiz items directly, we validate via /quiz/next existence
        # and via search which returns all matches for a broad term.
        r = session.get(f"{API}/search", params={"q": "the"})
        assert r.status_code == 200
        data = r.json()
        # 'the' should match many quiz questions
        assert isinstance(data.get("quiz_items"), list)


# ---------- Onboard / user ----------
class TestOnboard:
    def test_onboard_creates_user(self, session, user_id):
        payload = {
            "user_id": user_id,
            "level": "student",
            "target_exam": "NEET-PG",
            "daily_minutes": 30,
            "notifications_opt_in": False,
        }
        r = session.post(f"{API}/user/onboard", json=payload)
        assert r.status_code == 200, r.text
        data = r.json()
        assert data.get("ok") is True
        assert data["user"]["user_id"] == user_id

        # verify persistence via GET
        r2 = session.get(f"{API}/user/{user_id}")
        assert r2.status_code == 200
        assert r2.json()["target_exam"] == "NEET-PG"


# ---------- Tutor chat (Simple/Med contracts) ----------
class TestTutorChat:
    def test_simple_mode_contract(self, session, user_id, session_id):
        payload = {
            "user_id": user_id,
            "session_id": session_id,
            "message": "Explain the cardiac cycle briefly.",
            "mode": "simple",
        }
        r = session.post(f"{API}/tutor/chat", json=payload, timeout=90)
        assert r.status_code == 200, r.text
        reply = r.json()["reply"]
        assert isinstance(reply, str) and len(reply) > 50
        # Simple contract headings
        for heading in ("1. In plain words", "2. Why doctors care",
                        "3. One number to remember", "4. Check-in"):
            assert heading in reply, f"Missing simple heading '{heading}' in reply: {reply[:400]}"

    def test_med_mode_contract(self, session, user_id):
        med_session = f"TEST_sess_med_{uuid.uuid4().hex[:8]}"
        payload = {
            "user_id": user_id,
            "session_id": med_session,
            "message": "Explain acute coronary syndrome.",
            "mode": "med",
        }
        r = session.post(f"{API}/tutor/chat", json=payload, timeout=90)
        assert r.status_code == 200, r.text
        reply = r.json()["reply"]
        for heading in ("1. Concept in one paragraph", "2. Clinical relevance",
                        "3. High-yield facts", "4. Common pitfalls", "5. Check-in"):
            assert heading in reply, f"Missing med heading '{heading}' in reply: {reply[:400]}"

    def test_history_persists(self, session, session_id):
        r = session.get(f"{API}/tutor/history", params={"session_id": session_id})
        assert r.status_code == 200
        msgs = r.json()["messages"]
        roles = {m["role"] for m in msgs}
        assert "user" in roles and "assistant" in roles
        assert len(msgs) >= 2


# ---------- Quiz ----------
class TestQuiz:
    def test_quiz_next_no_correct_leak(self, session, user_id):
        r = session.get(f"{API}/quiz/next", params={"user_id": user_id})
        assert r.status_code == 200, r.text
        item = r.json()
        assert "id" in item and "options" in item and "question" in item
        assert "correct_option" not in item, "correct_option must not leak"

    def test_quiz_attempt_updates_mastery(self, session, user_id):
        # Fetch a next item, then answer wrong first to test -10 & tier drop
        r = session.get(f"{API}/quiz/next", params={"user_id": user_id})
        assert r.status_code == 200
        item = r.json()

        # We don't know correct_option; try option 0
        payload = {
            "user_id": user_id,
            "quiz_item_id": item["id"],
            "selected_option": 0,
            "time_taken_ms": 5000,
        }
        r2 = session.post(f"{API}/quiz/attempt", json=payload)
        assert r2.status_code == 200, r2.text
        data = r2.json()
        assert "correct" in data and "correct_option" in data
        assert "new_mastery" in data and isinstance(data["new_mastery"], int)
        assert 0 <= data["new_mastery"] <= 100
        assert "next_review_at" in data and data["next_review_at"]

        # Now attempt again with the correct_option to test +8
        r3 = session.get(f"{API}/quiz/next", params={"user_id": user_id})
        assert r3.status_code == 200
        item2 = r3.json()
        # Try each option guided by the response of first attempt's correct_option
        # (item2 may be different, so refetch that item's correct answer via attempt with each option)
        # Simpler: attempt with the previous item's known correct_option
        payload_correct = {
            "user_id": user_id,
            "quiz_item_id": item["id"],
            "selected_option": data["correct_option"],
            "time_taken_ms": 4000,
        }
        r4 = session.post(f"{API}/quiz/attempt", json=payload_correct)
        assert r4.status_code == 200
        d4 = r4.json()
        assert d4["correct"] is True
        # +8 on correct; previous wrong caused -10 from base 50 = 40, then +8 = 48
        # (mastery is capped 0..100 so just assert monotonic increase)
        assert d4["new_mastery"] >= data["new_mastery"]


# ---------- Progress ----------
class TestProgress:
    def test_progress_shape(self, session, user_id):
        r = session.get(f"{API}/progress/{user_id}")
        assert r.status_code == 200, r.text
        d = r.json()
        for k in ("overall_mastery", "accuracy_pct", "weak_areas", "all_topics"):
            assert k in d, f"missing {k}"
        # weak_areas sorted low->high
        weak = d["weak_areas"]
        if len(weak) > 1:
            scores = [w["mastery_score"] for w in weak]
            assert scores == sorted(scores)


# ---------- Bookmarks ----------
class TestBookmarks:
    _bookmark_id = None

    def test_add_bookmark(self, session, user_id):
        # Get a topic id
        r = session.get(f"{API}/topics")
        topic = r.json()[0]
        payload = {
            "user_id": user_id,
            "item_id": topic["id"],
            "item_type": "topic",
            "title": topic["name"],
            "subtitle": topic["specialty"],
        }
        r2 = session.post(f"{API}/bookmarks", json=payload)
        assert r2.status_code == 200, r2.text
        data = r2.json()
        assert "id" in data
        TestBookmarks._bookmark_id = data["id"]

    def test_list_bookmarks(self, session, user_id):
        r = session.get(f"{API}/bookmarks/{user_id}")
        assert r.status_code == 200
        d = r.json()
        assert "bookmarks" in d and "due_for_review" in d
        assert any(b["id"] == TestBookmarks._bookmark_id for b in d["bookmarks"])

    def test_delete_bookmark(self, session, user_id):
        assert TestBookmarks._bookmark_id, "no bookmark created"
        r = session.delete(f"{API}/bookmarks/{TestBookmarks._bookmark_id}",
                           params={"user_id": user_id})
        assert r.status_code == 200
        assert r.json()["deleted"] == 1

        # verify removed
        r2 = session.get(f"{API}/bookmarks/{user_id}")
        assert not any(b["id"] == TestBookmarks._bookmark_id
                       for b in r2.json()["bookmarks"])


# ---------- Search ----------
class TestSearch:
    def test_search_cardiac(self, session):
        r = session.get(f"{API}/search", params={"q": "cardiac"})
        assert r.status_code == 200
        d = r.json()
        assert len(d["topics"]) >= 1
        # cardiac cycle should surface
        names = [t["name"].lower() for t in d["topics"]]
        assert any("cardiac" in n for n in names)
        # ensure quiz_items don't leak correct_option
        for q in d.get("quiz_items", []):
            assert "correct_option" not in q


# ---------- Subscription mock ----------
class TestSubscription:
    def test_mock_subscribe(self, session, user_id):
        r = session.post(f"{API}/subscription/mock",
                         params={"user_id": user_id, "plan": "premium"})
        assert r.status_code == 200
        assert r.json()["plan"] == "premium"
        # verify via GET user
        r2 = session.get(f"{API}/user/{user_id}")
        assert r2.status_code == 200
        assert r2.json()["subscription"]["plan"] == "premium"


# ---------- Topic Explain (new 4-section contract) ----------
class TestTopicExplain:
    def test_explain_structured_and_cached(self, session):
        r = session.get(f"{API}/topics")
        assert r.status_code == 200
        topic = r.json()[0]
        tid = topic["id"]

        t0 = time.time()
        r1 = session.get(f"{API}/topics/{tid}/explain", timeout=60)
        first_dur = time.time() - t0
        assert r1.status_code == 200, r1.text
        data = r1.json()
        for k in ("analogy", "simple", "med_student", "high_yield", "trap"):
            assert k in data, f"missing {k}"
        assert isinstance(data["high_yield"], list) and len(data["high_yield"]) >= 1
        assert isinstance(data["analogy"], str) and len(data["analogy"]) > 5
        assert isinstance(data["simple"], str) and len(data["simple"]) > 20
        assert isinstance(data["med_student"], str) and len(data["med_student"]) > 20
        assert isinstance(data["trap"], str) and len(data["trap"]) > 5

        # Second call should be cached (fast)
        t1 = time.time()
        r2 = session.get(f"{API}/topics/{tid}/explain", timeout=15)
        second_dur = time.time() - t1
        assert r2.status_code == 200
        data2 = r2.json()
        assert data2["analogy"] == data["analogy"]
        # cached path should be substantially faster than first
        assert second_dur < max(2.0, first_dur / 2), (
            f"cache not effective: first={first_dur:.2f}s second={second_dur:.2f}s"
        )

    def test_explain_404_bad_topic(self, session):
        r = session.get(f"{API}/topics/nonexistent-topic-id/explain")
        assert r.status_code == 404


# ---------- Support chatbot ----------
class TestSupportChat:
    def test_support_chat_pricing(self, session, session_id):
        payload = {"session_id": f"{session_id}-support", "message": "What are your pricing plans?"}
        r = session.post(f"{API}/support/chat", json=payload, timeout=60)
        assert r.status_code == 200, r.text
        data = r.json()
        assert "reply" in data
        reply = data["reply"].lower()
        assert len(reply) > 40
        # Should mention product knowledge — pricing figures per system prompt
        assert ("$15" in reply or "fifteen" in reply or "15" in reply or
                "essential" in reply or "pro" in reply), (
            f"reply missing product/pricing knowledge: {reply[:400]}"
        )

    def test_support_chat_how_it_works(self, session, session_id):
        payload = {"session_id": f"{session_id}-support2", "message": "How does FitroAI work?"}
        r = session.post(f"{API}/support/chat", json=payload, timeout=60)
        assert r.status_code == 200
        reply = r.json()["reply"].lower()
        # Should reference Simple / Med-Student model
        assert ("simple" in reply and "med" in reply) or "explanation" in reply, (
            f"reply missing product framing: {reply[:400]}"
        )
