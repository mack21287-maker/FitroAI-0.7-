"""
Backend test for Supabase progress-tracking migration verification.

This test verifies:
1. No live MongoDB progress queries remain (static check done manually)
2. Existing endpoints return correct empty defaults
3. Regression on unrelated endpoints
4. No rows written to MongoDB activity or topic_interactions collections
"""

import requests
import json
from motor.motor_asyncio import AsyncIOMotorClient
import asyncio
import os
from dotenv import load_dotenv
from pathlib import Path

# Load environment variables
ROOT_DIR = Path(__file__).parent / "backend"
load_dotenv(ROOT_DIR / '.env')

MONGO_URL = os.environ.get('MONGO_URL', 'mongodb://localhost:27017')
DB_NAME = os.environ.get('DB_NAME', 'test_database')

# Backend URL from frontend/.env
frontend_env_path = Path(__file__).parent / "frontend" / ".env"
with open(frontend_env_path) as f:
    for line in f:
        if line.startswith('EXPO_PUBLIC_BACKEND_URL='):
            BACKEND_URL = line.split('=', 1)[1].strip()
            break

BASE_URL = f"{BACKEND_URL}/api"

print(f"Testing backend at: {BASE_URL}")
print(f"MongoDB: {MONGO_URL}/{DB_NAME}")
print("=" * 80)

# MongoDB client for count verification
client = AsyncIOMotorClient(MONGO_URL)
db = client[DB_NAME]


async def get_mongo_counts():
    """Get current document counts for activity and topic_interactions."""
    activity_count = await db.activity.count_documents({})
    topic_interactions_count = await db.topic_interactions.count_documents({})
    return activity_count, topic_interactions_count


def test_health_check():
    """Test GET /api/ returns correct response."""
    print("\n1. Testing GET /api/ (health check)")
    print("-" * 80)
    
    response = requests.get(f"{BASE_URL}/")
    print(f"Status: {response.status_code}")
    print(f"Response: {response.json()}")
    
    assert response.status_code == 200, f"Expected 200, got {response.status_code}"
    data = response.json()
    assert data.get("app") == "FitroAI", f"Expected app='FitroAI', got {data.get('app')}"
    assert data.get("status") == "ok", f"Expected status='ok', got {data.get('status')}"
    
    print("✅ PASS: Health check endpoint working correctly")
    return True


def test_home_endpoint():
    """Test GET /api/home/{user_id} returns empty defaults."""
    print("\n2. Testing GET /api/home/{user_id} (empty defaults)")
    print("-" * 80)
    
    test_user_id = "test_migration_user_001"
    response = requests.get(f"{BASE_URL}/home/{test_user_id}")
    print(f"Status: {response.status_code}")
    print(f"Response: {json.dumps(response.json(), indent=2)}")
    
    assert response.status_code == 200, f"Expected 200, got {response.status_code}"
    data = response.json()
    
    # Verify exact shape and types
    assert "streak_days" in data, "Missing 'streak_days' field"
    assert data["streak_days"] == 0, f"Expected streak_days=0, got {data['streak_days']}"
    assert isinstance(data["streak_days"], int), f"streak_days should be int, got {type(data['streak_days'])}"
    
    assert "total_hours_this_week" in data, "Missing 'total_hours_this_week' field"
    assert data["total_hours_this_week"] == 0.0, f"Expected total_hours_this_week=0.0, got {data['total_hours_this_week']}"
    assert isinstance(data["total_hours_this_week"], (int, float)), f"total_hours_this_week should be number, got {type(data['total_hours_this_week'])}"
    
    assert "today_active" in data, "Missing 'today_active' field"
    assert data["today_active"] == False, f"Expected today_active=False, got {data['today_active']}"
    assert isinstance(data["today_active"], bool), f"today_active should be bool, got {type(data['today_active'])}"
    
    assert "recent_topics" in data, "Missing 'recent_topics' field"
    assert data["recent_topics"] == [], f"Expected recent_topics=[], got {data['recent_topics']}"
    assert isinstance(data["recent_topics"], list), f"recent_topics should be list, got {type(data['recent_topics'])}"
    
    assert "due_for_review" in data, "Missing 'due_for_review' field"
    assert data["due_for_review"] == [], f"Expected due_for_review=[], got {data['due_for_review']}"
    assert isinstance(data["due_for_review"], list), f"due_for_review should be list, got {type(data['due_for_review'])}"
    
    print("✅ PASS: Home endpoint returns correct empty defaults with proper types")
    return True


def test_progress_summary_endpoint():
    """Test GET /api/progress/{user_id}/summary returns empty defaults."""
    print("\n3. Testing GET /api/progress/{user_id}/summary (empty defaults)")
    print("-" * 80)
    
    test_user_id = "test_migration_user_002"
    response = requests.get(f"{BASE_URL}/progress/{test_user_id}/summary")
    print(f"Status: {response.status_code}")
    print(f"Response: {json.dumps(response.json(), indent=2)}")
    
    assert response.status_code == 200, f"Expected 200, got {response.status_code}"
    data = response.json()
    
    # Verify exact shape and types
    assert "streak_days" in data, "Missing 'streak_days' field"
    assert data["streak_days"] == 0, f"Expected streak_days=0, got {data['streak_days']}"
    
    assert "weekly_hours" in data, "Missing 'weekly_hours' field"
    assert isinstance(data["weekly_hours"], list), f"weekly_hours should be list, got {type(data['weekly_hours'])}"
    assert len(data["weekly_hours"]) == 7, f"Expected 7 elements in weekly_hours, got {len(data['weekly_hours'])}"
    assert all(h == 0 for h in data["weekly_hours"]), f"Expected all zeros in weekly_hours, got {data['weekly_hours']}"
    
    assert "total_hours_this_week" in data, "Missing 'total_hours_this_week' field"
    assert data["total_hours_this_week"] == 0.0, f"Expected total_hours_this_week=0.0, got {data['total_hours_this_week']}"
    
    assert "today_active" in data, "Missing 'today_active' field"
    assert data["today_active"] == False, f"Expected today_active=False, got {data['today_active']}"
    
    print("✅ PASS: Progress summary endpoint returns correct empty defaults")
    return True


def test_activity_log_endpoint():
    """Test POST /api/activity/log returns {ok: true} without creating MongoDB docs."""
    print("\n4. Testing POST /api/activity/log (no-op stub)")
    print("-" * 80)
    
    test_user_id = "test_migration_user_003"
    payload = {
        "user_id": test_user_id,
        "kind": "topic",
        "seconds": 60,
        "topic_id": "test_topic_x",
        "topic_name": "Test Topic Name",
        "topic_specialty": "Test Specialty"
    }
    
    print(f"Payload: {json.dumps(payload, indent=2)}")
    response = requests.post(f"{BASE_URL}/activity/log", json=payload)
    print(f"Status: {response.status_code}")
    print(f"Response: {response.json()}")
    
    assert response.status_code == 200, f"Expected 200, got {response.status_code}"
    data = response.json()
    assert "ok" in data, "Missing 'ok' field in response"
    assert data["ok"] == True, f"Expected ok=true, got {data['ok']}"
    
    print("✅ PASS: Activity log endpoint returns {ok: true}")
    return True


def test_topics_endpoint():
    """Test GET /api/topics returns list of topics (regression test)."""
    print("\n5. Testing GET /api/topics (regression)")
    print("-" * 80)
    
    response = requests.get(f"{BASE_URL}/topics")
    print(f"Status: {response.status_code}")
    
    assert response.status_code == 200, f"Expected 200, got {response.status_code}"
    data = response.json()
    assert isinstance(data, list), f"Expected list, got {type(data)}"
    assert len(data) > 0, "Expected at least one topic"
    
    # Check first topic has required fields
    if data:
        topic = data[0]
        assert "id" in topic, "Topic missing 'id' field"
        assert "name" in topic, "Topic missing 'name' field"
        assert "specialty" in topic, "Topic missing 'specialty' field"
        print(f"Sample topic: {topic['name']} ({topic['specialty']})")
    
    print(f"✅ PASS: Topics endpoint returns {len(data)} topics")
    return True


def test_tutor_chat_endpoint():
    """Test POST /api/tutor/chat returns reply (regression test)."""
    print("\n6. Testing POST /api/tutor/chat (regression)")
    print("-" * 80)
    
    payload = {
        "user_id": "test_migration_user_004",
        "session_id": "test_session_migration_001",
        "message": "What is the cardiac cycle?",
        "mode": "simple"
    }
    
    print(f"Payload: {json.dumps(payload, indent=2)}")
    response = requests.post(f"{BASE_URL}/tutor/chat", json=payload, timeout=30)
    print(f"Status: {response.status_code}")
    
    assert response.status_code == 200, f"Expected 200, got {response.status_code}"
    data = response.json()
    assert "reply" in data, "Missing 'reply' field in response"
    assert isinstance(data["reply"], str), f"reply should be string, got {type(data['reply'])}"
    assert len(data["reply"]) > 0, "reply should not be empty"
    
    print(f"Reply preview: {data['reply'][:150]}...")
    print("✅ PASS: Tutor chat endpoint returns reply")
    return True


def test_support_chat_endpoint():
    """Test POST /api/support/chat returns reply (regression test)."""
    print("\n7. Testing POST /api/support/chat (regression)")
    print("-" * 80)
    
    payload = {
        "session_id": "test_support_session_001",
        "message": "What is FitroAI?"
    }
    
    print(f"Payload: {json.dumps(payload, indent=2)}")
    response = requests.post(f"{BASE_URL}/support/chat", json=payload, timeout=30)
    print(f"Status: {response.status_code}")
    
    assert response.status_code == 200, f"Expected 200, got {response.status_code}"
    data = response.json()
    assert "reply" in data, "Missing 'reply' field in response"
    assert isinstance(data["reply"], str), f"reply should be string, got {type(data['reply'])}"
    assert len(data["reply"]) > 0, "reply should not be empty"
    
    print(f"Reply preview: {data['reply'][:150]}...")
    print("✅ PASS: Support chat endpoint returns reply")
    return True


def test_quiz_attempt_endpoint():
    """Test POST /api/quiz/attempt returns correct shape (regression test)."""
    print("\n8. Testing POST /api/quiz/attempt (regression)")
    print("-" * 80)
    
    # First get a quiz question
    test_user_id = "test_migration_user_005"
    response = requests.get(f"{BASE_URL}/quiz/next?user_id={test_user_id}")
    assert response.status_code == 200, f"Failed to get quiz question: {response.status_code}"
    quiz_item = response.json()
    print(f"Got quiz item: {quiz_item.get('id')}")
    
    # Submit an attempt
    payload = {
        "user_id": test_user_id,
        "quiz_item_id": quiz_item["id"],
        "selected_option": 0,
        "time_taken_ms": 5000
    }
    
    print(f"Payload: {json.dumps(payload, indent=2)}")
    response = requests.post(f"{BASE_URL}/quiz/attempt", json=payload)
    print(f"Status: {response.status_code}")
    print(f"Response: {json.dumps(response.json(), indent=2)}")
    
    assert response.status_code == 200, f"Expected 200, got {response.status_code}"
    data = response.json()
    
    # Verify response shape
    assert "correct" in data, "Missing 'correct' field"
    assert isinstance(data["correct"], bool), f"correct should be bool, got {type(data['correct'])}"
    
    assert "correct_option" in data, "Missing 'correct_option' field"
    assert isinstance(data["correct_option"], int), f"correct_option should be int, got {type(data['correct_option'])}"
    
    assert "explanation" in data, "Missing 'explanation' field"
    assert isinstance(data["explanation"], str), f"explanation should be string, got {type(data['explanation'])}"
    
    assert "new_mastery" in data, "Missing 'new_mastery' field"
    assert isinstance(data["new_mastery"], int), f"new_mastery should be int, got {type(data['new_mastery'])}"
    
    assert "next_review_at" in data, "Missing 'next_review_at' field"
    assert isinstance(data["next_review_at"], str), f"next_review_at should be string, got {type(data['next_review_at'])}"
    
    print("✅ PASS: Quiz attempt endpoint returns correct shape")
    return True


async def verify_mongo_counts(initial_activity_count, initial_topic_interactions_count):
    """Verify MongoDB counts haven't changed."""
    print("\n9. Verifying MongoDB document counts")
    print("-" * 80)
    
    final_activity_count, final_topic_interactions_count = await get_mongo_counts()
    
    print(f"activity collection:")
    print(f"  Initial count: {initial_activity_count}")
    print(f"  Final count:   {final_activity_count}")
    print(f"  Change:        {final_activity_count - initial_activity_count}")
    
    print(f"\ntopic_interactions collection:")
    print(f"  Initial count: {initial_topic_interactions_count}")
    print(f"  Final count:   {final_topic_interactions_count}")
    print(f"  Change:        {final_topic_interactions_count - initial_topic_interactions_count}")
    
    assert final_activity_count == initial_activity_count, \
        f"activity count changed! Initial: {initial_activity_count}, Final: {final_activity_count}"
    
    assert final_topic_interactions_count == initial_topic_interactions_count, \
        f"topic_interactions count changed! Initial: {initial_topic_interactions_count}, Final: {final_topic_interactions_count}"
    
    print("\n✅ PASS: No documents written to activity or topic_interactions collections")
    return True


async def main():
    """Run all tests."""
    print("\n" + "=" * 80)
    print("SUPABASE PROGRESS-TRACKING MIGRATION VERIFICATION")
    print("=" * 80)
    
    # Get initial MongoDB counts
    print("\nGetting initial MongoDB document counts...")
    initial_activity_count, initial_topic_interactions_count = await get_mongo_counts()
    print(f"Initial activity count: {initial_activity_count}")
    print(f"Initial topic_interactions count: {initial_topic_interactions_count}")
    
    results = []
    
    try:
        # Run all tests
        results.append(("Health Check", test_health_check()))
        results.append(("Home Endpoint", test_home_endpoint()))
        results.append(("Progress Summary", test_progress_summary_endpoint()))
        results.append(("Activity Log", test_activity_log_endpoint()))
        results.append(("Topics List", test_topics_endpoint()))
        results.append(("Tutor Chat", test_tutor_chat_endpoint()))
        results.append(("Support Chat", test_support_chat_endpoint()))
        results.append(("Quiz Attempt", test_quiz_attempt_endpoint()))
        results.append(("MongoDB Counts", await verify_mongo_counts(initial_activity_count, initial_topic_interactions_count)))
        
    except Exception as e:
        print(f"\n❌ TEST FAILED: {e}")
        import traceback
        traceback.print_exc()
        return False
    
    # Summary
    print("\n" + "=" * 80)
    print("TEST SUMMARY")
    print("=" * 80)
    
    for test_name, passed in results:
        status = "✅ PASS" if passed else "❌ FAIL"
        print(f"{status}: {test_name}")
    
    all_passed = all(result[1] for result in results)
    
    print("\n" + "=" * 80)
    if all_passed:
        print("🎉 ALL TESTS PASSED")
    else:
        print("❌ SOME TESTS FAILED")
    print("=" * 80)
    
    return all_passed


if __name__ == "__main__":
    success = asyncio.run(main())
    exit(0 if success else 1)
