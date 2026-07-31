"""Iteration 5: Spaced Review + Reminders pipeline + regression checks."""
import os
import time
import uuid
from datetime import datetime, timedelta, timezone

import pytest
import requests
from pymongo import MongoClient

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://emergent-llm-api-291.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"

MONGO_URL = os.environ.get("MONGO_URL", "mongodb://localhost:27017")
DB_NAME = os.environ.get("DB_NAME", "test_database")

DEMO_USER = "demo-review-user"


@pytest.fixture(scope="module")
def db():
    client = MongoClient(MONGO_URL)
    return client[DB_NAME]


# ---------- /api/home + due_for_review ---------- #
class TestHomeDueForReview:
    def test_brand_new_user_has_empty_due(self):
        uid = f"TEST_new_{uuid.uuid4().hex[:8]}"
        r = requests.get(f"{API}/home/{uid}")
        assert r.status_code == 200
        data = r.json()
        assert data["due_for_review"] == []
        assert data["recent_topics"] == []

    def test_demo_user_has_due_topics(self):
        r = requests.get(f"{API}/home/{DEMO_USER}")
        assert r.status_code == 200
        d = r.json()
        assert isinstance(d["due_for_review"], list)
        assert len(d["due_for_review"]) >= 1
        assert len(d["due_for_review"]) <= 3

    def test_recent_and_due_are_mutually_exclusive(self):
        d = requests.get(f"{API}/home/{DEMO_USER}").json()
        recent_ids = {t["id"] for t in d["recent_topics"]}
        due_ids = {t["id"] for t in d["due_for_review"]}
        assert recent_ids.isdisjoint(due_ids), f"Overlap: {recent_ids & due_ids}"

    def test_due_sorted_oldest_first(self):
        d = requests.get(f"{API}/home/{DEMO_USER}").json()
        due = d["due_for_review"]
        days = [t["days_since"] for t in due]
        assert days == sorted(days, reverse=True), f"Not oldest-first: {days}"

    def test_due_ignores_topics_older_than_30_days(self):
        d = requests.get(f"{API}/home/{DEMO_USER}").json()
        for t in d["due_for_review"]:
            assert t["days_since"] <= 30

    def test_due_capped_at_3(self):
        d = requests.get(f"{API}/home/{DEMO_USER}").json()
        assert len(d["due_for_review"]) <= 3

    def test_due_items_have_subject_and_name(self):
        d = requests.get(f"{API}/home/{DEMO_USER}").json()
        for t in d["due_for_review"]:
            assert t.get("name")
            assert "specialty" in t
            assert "days_since" in t


# ---------- Reminders pipeline ---------- #
class TestReminders:
    def test_scan_enqueues_spaced_review(self, db):
        # Clean slate for demo user reminders for today
        db.reminders.delete_many({"user_id": DEMO_USER, "kind": "spaced_review"})
        r = requests.post(f"{API}/reminders/scan/{DEMO_USER}")
        assert r.status_code == 200
        data = r.json()
        assert data["count"] >= 1
        for rem in data["enqueued"]:
            assert rem["kind"] == "spaced_review"
            assert "Quick refresh:" in rem["body"]
            assert "🔁" in rem["body"]
            assert rem["dedup_key"].startswith("spaced_review:")

    def test_scan_is_idempotent_same_day(self):
        r1 = requests.post(f"{API}/reminders/scan/{DEMO_USER}").json()
        r2 = requests.post(f"{API}/reminders/scan/{DEMO_USER}").json()
        # First call should already have enqueued them; second must be 0
        assert r2["count"] == 0, f"Duplicates enqueued: {r2}"

    def test_list_reminders_sorted(self):
        r = requests.get(f"{API}/reminders/{DEMO_USER}")
        assert r.status_code == 200
        rems = r.json()["reminders"]
        assert len(rems) >= 1
        sched = [x.get("scheduled_for") for x in rems]
        assert sched == sorted(sched)

    def test_new_user_scan_empty(self):
        uid = f"TEST_new_{uuid.uuid4().hex[:8]}"
        r = requests.post(f"{API}/reminders/scan/{uid}").json()
        assert r["count"] == 0
        assert r["enqueued"] == []


# ---------- Regression ---------- #
class TestRegression:
    def test_support_chat(self):
        r = requests.post(
            f"{API}/support/chat",
            json={"session_id": f"TEST_{uuid.uuid4().hex[:6]}", "message": "Hi, how do I reset streak?"},
            timeout=60,
        )
        assert r.status_code == 200, r.text
        data = r.json()
        assert data.get("reply") or data.get("message") or data.get("text")

    def test_tutor_chat_logs_interaction(self, db):
        uid = f"TEST_tutor_{uuid.uuid4().hex[:6]}"
        r = requests.post(
            f"{API}/tutor/chat",
            json={
                "user_id": uid,
                "session_id": f"sess_{uuid.uuid4().hex[:6]}",
                "message": "Explain the Krebs cycle briefly",
                "mode": "simple",
            },
            timeout=90,
        )
        assert r.status_code == 200, r.text
        # Give the async logging a moment
        time.sleep(1)
        cnt = db.topic_interactions.count_documents({"user_id": uid})
        assert cnt >= 1, "tutor/chat should have auto-logged a topic_interaction"

    def test_topic_explain_returns_json(self):
        # Grab an existing topic
        topics = requests.get(f"{API}/topics").json()
        if not topics:
            pytest.skip("No topics seeded")
        tid = topics[0]["id"] if isinstance(topics, list) else topics.get("topics", [{}])[0].get("id")
        if not tid:
            pytest.skip("No topic id resolvable")
        r = requests.get(f"{API}/topics/{tid}/explain", timeout=60)
        assert r.status_code == 200, r.text
        j = r.json()
        assert isinstance(j, dict)
        # Expect explanation/analogy fields commonly used by app
        assert any(k in j for k in ("explanation", "analogy", "plain_language", "content"))

    def test_quiz_next_and_attempt(self):
        # Need topic_id -- pick first seeded topic
        topics_resp = requests.get(f"{API}/topics").json()
        topics_list = topics_resp if isinstance(topics_resp, list) else topics_resp.get("topics", [])
        if not topics_list:
            pytest.skip("No topics seeded")
        topic_id = topics_list[0]["id"]
        r = requests.get(f"{API}/quiz/next", params={"user_id": "TEST_quiz", "topic_id": topic_id}, timeout=30)
        assert r.status_code == 200, r.text
        q = r.json()
        qid = q.get("id")
        if not qid:
            pytest.skip(f"Could not resolve quiz id: {list(q.keys())}")
        payload = {
            "user_id": "TEST_quiz",
            "quiz_item_id": qid,
            "selected_option": 0,
            "time_taken_ms": 3000,
        }
        r2 = requests.post(f"{API}/quiz/attempt", json=payload, timeout=30)
        assert r2.status_code in (200, 201), r2.text
        d = r2.json()
        assert "correct" in d
        assert "correct_option" in d
