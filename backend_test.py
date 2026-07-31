"""Comprehensive backend API tests for FitroAI"""
import requests
import json
import uuid
from datetime import datetime

# Backend URL from frontend/.env
BASE_URL = "https://fitro-ai-clone.preview.emergentagent.com/api"

# Test data
test_user_id = str(uuid.uuid4())
test_session_id = str(uuid.uuid4())

def print_test(name, passed, details=""):
    status = "✅ PASS" if passed else "❌ FAIL"
    print(f"{status} - {name}")
    if details:
        print(f"   Details: {details}")
    print()

def test_health_check():
    """Test GET /api/"""
    try:
        response = requests.get(f"{BASE_URL}/")
        passed = response.status_code == 200 and "status" in response.json()
        print_test("Health Check (GET /api/)", passed, 
                   f"Status: {response.status_code}, Response: {response.json()}")
        return passed
    except Exception as e:
        print_test("Health Check (GET /api/)", False, f"Error: {str(e)}")
        return False

def test_topics_list():
    """Test GET /api/topics"""
    try:
        response = requests.get(f"{BASE_URL}/topics")
        data = response.json()
        passed = response.status_code == 200 and isinstance(data, list) and len(data) >= 12
        print_test("List Topics (GET /api/topics)", passed,
                   f"Status: {response.status_code}, Topics count: {len(data)}")
        return passed, data
    except Exception as e:
        print_test("List Topics (GET /api/topics)", False, f"Error: {str(e)}")
        return False, []

def test_topic_detail(topic_id):
    """Test GET /api/topics/{id}"""
    try:
        response = requests.get(f"{BASE_URL}/topics/{topic_id}")
        data = response.json()
        passed = response.status_code == 200 and "id" in data and "name" in data
        print_test(f"Get Topic Detail (GET /api/topics/{topic_id})", passed,
                   f"Status: {response.status_code}, Topic: {data.get('name', 'N/A')}")
        return passed
    except Exception as e:
        print_test(f"Get Topic Detail (GET /api/topics/{topic_id})", False, f"Error: {str(e)}")
        return False

def test_topic_explain(topic_id):
    """Test GET /api/topics/{id}/explain - Claude Sonnet 4.5 via OpenRouter"""
    try:
        response = requests.get(f"{BASE_URL}/topics/{topic_id}/explain", timeout=60)
        data = response.json()
        required_keys = ["analogy", "simple", "med_student", "high_yield", "trap", "check_in"]
        has_all_keys = all(key in data for key in required_keys)
        has_content = all(data.get(key) for key in ["analogy", "simple", "med_student"])
        passed = response.status_code == 200 and has_all_keys and has_content
        
        details = f"Status: {response.status_code}"
        if passed:
            details += f", Keys present: {list(data.keys())}, Analogy length: {len(data.get('analogy', ''))}"
        else:
            details += f", Missing keys: {[k for k in required_keys if k not in data]}"
        
        print_test(f"Topic Explanation - LLM Call (GET /api/topics/{topic_id}/explain)", passed, details)
        return passed
    except Exception as e:
        print_test(f"Topic Explanation - LLM Call (GET /api/topics/{topic_id}/explain)", False, f"Error: {str(e)}")
        return False

def test_user_onboard():
    """Test POST /api/user/onboard"""
    try:
        payload = {
            "user_id": test_user_id,
            "level": "student",
            "target_exam": "USMLE Step 1",
            "daily_minutes": 60,
            "notifications_opt_in": True
        }
        response = requests.post(f"{BASE_URL}/user/onboard", json=payload)
        data = response.json()
        passed = response.status_code == 200 and data.get("ok") == True and "user" in data
        print_test("User Onboarding (POST /api/user/onboard)", passed,
                   f"Status: {response.status_code}, User ID: {test_user_id}")
        return passed
    except Exception as e:
        print_test("User Onboarding (POST /api/user/onboard)", False, f"Error: {str(e)}")
        return False

def test_get_user():
    """Test GET /api/user/{id}"""
    try:
        response = requests.get(f"{BASE_URL}/user/{test_user_id}")
        data = response.json()
        passed = response.status_code == 200 and data.get("user_id") == test_user_id
        print_test(f"Get User (GET /api/user/{test_user_id})", passed,
                   f"Status: {response.status_code}, Level: {data.get('level', 'N/A')}")
        return passed
    except Exception as e:
        print_test(f"Get User (GET /api/user/{test_user_id})", False, f"Error: {str(e)}")
        return False

def test_quiz_next(topic_id=None):
    """Test GET /api/quiz/next"""
    try:
        url = f"{BASE_URL}/quiz/next?user_id={test_user_id}"
        if topic_id:
            url += f"&topic_id={topic_id}"
        response = requests.get(url)
        data = response.json()
        passed = response.status_code == 200 and "question" in data and "options" in data
        print_test("Get Next Quiz (GET /api/quiz/next)", passed,
                   f"Status: {response.status_code}, Question: {data.get('question', 'N/A')[:50]}...")
        return passed, data
    except Exception as e:
        print_test("Get Next Quiz (GET /api/quiz/next)", False, f"Error: {str(e)}")
        return False, {}

def test_quiz_attempt(quiz_item_id):
    """Test POST /api/quiz/attempt"""
    try:
        payload = {
            "user_id": test_user_id,
            "quiz_item_id": quiz_item_id,
            "selected_option": 0,
            "time_taken_ms": 5000
        }
        response = requests.post(f"{BASE_URL}/quiz/attempt", json=payload)
        data = response.json()
        passed = response.status_code == 200 and "correct" in data and "explanation" in data
        print_test("Submit Quiz Attempt (POST /api/quiz/attempt)", passed,
                   f"Status: {response.status_code}, Correct: {data.get('correct', 'N/A')}")
        return passed
    except Exception as e:
        print_test("Submit Quiz Attempt (POST /api/quiz/attempt)", False, f"Error: {str(e)}")
        return False

def test_progress():
    """Test GET /api/progress/{user_id}"""
    try:
        response = requests.get(f"{BASE_URL}/progress/{test_user_id}")
        data = response.json()
        passed = response.status_code == 200 and "overall_mastery" in data
        print_test(f"Get Progress (GET /api/progress/{test_user_id})", passed,
                   f"Status: {response.status_code}, Mastery: {data.get('overall_mastery', 'N/A')}")
        return passed
    except Exception as e:
        print_test(f"Get Progress (GET /api/progress/{test_user_id})", False, f"Error: {str(e)}")
        return False

def test_progress_summary():
    """Test GET /api/progress/{user_id}/summary"""
    try:
        response = requests.get(f"{BASE_URL}/progress/{test_user_id}/summary")
        data = response.json()
        passed = response.status_code == 200 and "streak_days" in data and "weekly_hours" in data
        print_test(f"Get Progress Summary (GET /api/progress/{test_user_id}/summary)", passed,
                   f"Status: {response.status_code}, Streak: {data.get('streak_days', 'N/A')} days")
        return passed
    except Exception as e:
        print_test(f"Get Progress Summary (GET /api/progress/{test_user_id}/summary)", False, f"Error: {str(e)}")
        return False

def test_home():
    """Test GET /api/home/{user_id}"""
    try:
        response = requests.get(f"{BASE_URL}/home/{test_user_id}")
        data = response.json()
        passed = response.status_code == 200 and "streak_days" in data and "recent_topics" in data
        print_test(f"Get Home Data (GET /api/home/{test_user_id})", passed,
                   f"Status: {response.status_code}, Recent topics: {len(data.get('recent_topics', []))}")
        return passed
    except Exception as e:
        print_test(f"Get Home Data (GET /api/home/{test_user_id})", False, f"Error: {str(e)}")
        return False

def test_activity_log(topic_id):
    """Test POST /api/activity/log"""
    try:
        payload = {
            "user_id": test_user_id,
            "kind": "topic",
            "seconds": 120,
            "topic_id": topic_id,
            "topic_name": "Test Topic",
            "topic_specialty": "Cardiology"
        }
        response = requests.post(f"{BASE_URL}/activity/log", json=payload)
        data = response.json()
        passed = response.status_code == 200 and data.get("ok") == True
        print_test("Log Activity (POST /api/activity/log)", passed,
                   f"Status: {response.status_code}")
        return passed
    except Exception as e:
        print_test("Log Activity (POST /api/activity/log)", False, f"Error: {str(e)}")
        return False

def test_bookmarks():
    """Test POST /api/bookmarks, GET /api/bookmarks/{user_id}, DELETE /api/bookmarks/{id}"""
    try:
        # Create bookmark
        payload = {
            "user_id": test_user_id,
            "item_id": "test-item-123",
            "item_type": "topic",
            "title": "Test Bookmark",
            "subtitle": "Test subtitle"
        }
        response = requests.post(f"{BASE_URL}/bookmarks", json=payload)
        data = response.json()
        bookmark_id = data.get("id")
        passed_create = response.status_code == 200 and bookmark_id
        print_test("Create Bookmark (POST /api/bookmarks)", passed_create,
                   f"Status: {response.status_code}, Bookmark ID: {bookmark_id}")
        
        # List bookmarks
        response = requests.get(f"{BASE_URL}/bookmarks/{test_user_id}")
        data = response.json()
        passed_list = response.status_code == 200 and "bookmarks" in data
        print_test(f"List Bookmarks (GET /api/bookmarks/{test_user_id})", passed_list,
                   f"Status: {response.status_code}, Count: {len(data.get('bookmarks', []))}")
        
        # Delete bookmark
        if bookmark_id:
            response = requests.delete(f"{BASE_URL}/bookmarks/{bookmark_id}?user_id={test_user_id}")
            data = response.json()
            passed_delete = response.status_code == 200 and data.get("deleted") == 1
            print_test(f"Delete Bookmark (DELETE /api/bookmarks/{bookmark_id})", passed_delete,
                       f"Status: {response.status_code}, Deleted: {data.get('deleted', 0)}")
        else:
            passed_delete = False
            print_test("Delete Bookmark (DELETE /api/bookmarks/{id})", False, "No bookmark ID to delete")
        
        return passed_create and passed_list and passed_delete
    except Exception as e:
        print_test("Bookmarks Operations", False, f"Error: {str(e)}")
        return False

def test_search():
    """Test GET /api/search?q=..."""
    try:
        response = requests.get(f"{BASE_URL}/search?q=cardiac")
        data = response.json()
        passed = response.status_code == 200 and "topics" in data and "quiz_items" in data
        print_test("Search (GET /api/search?q=cardiac)", passed,
                   f"Status: {response.status_code}, Topics: {len(data.get('topics', []))}, Quiz items: {len(data.get('quiz_items', []))}")
        return passed
    except Exception as e:
        print_test("Search (GET /api/search?q=cardiac)", False, f"Error: {str(e)}")
        return False

def test_subscription_mock():
    """Test POST /api/subscription/mock"""
    try:
        response = requests.post(f"{BASE_URL}/subscription/mock?user_id={test_user_id}&plan=premium")
        data = response.json()
        passed = response.status_code == 200 and data.get("ok") == True
        print_test("Mock Subscription (POST /api/subscription/mock)", passed,
                   f"Status: {response.status_code}, Plan: {data.get('plan', 'N/A')}")
        return passed
    except Exception as e:
        print_test("Mock Subscription (POST /api/subscription/mock)", False, f"Error: {str(e)}")
        return False

def test_support_chat():
    """Test POST /api/support/chat - GPT-5.2 via OpenRouter"""
    try:
        payload = {
            "session_id": str(uuid.uuid4()),
            "message": "What is FitroAI and how does it help medical students?"
        }
        response = requests.post(f"{BASE_URL}/support/chat", json=payload, timeout=60)
        data = response.json()
        reply = data.get("reply", "")
        # Check if reply is substantial and mentions FitroAI
        passed = (response.status_code == 200 and 
                 len(reply) > 50 and 
                 ("FitroAI" in reply or "medical" in reply.lower() or "student" in reply.lower()))
        print_test("Support Chat - GPT-5.2 LLM (POST /api/support/chat)", passed,
                   f"Status: {response.status_code}, Reply length: {len(reply)}, Preview: {reply[:100]}...")
        return passed
    except Exception as e:
        print_test("Support Chat - GPT-5.2 LLM (POST /api/support/chat)", False, f"Error: {str(e)}")
        return False

def test_tutor_chat_simple():
    """Test POST /api/tutor/chat in simple mode - Claude Sonnet 4.5 via OpenRouter"""
    try:
        payload = {
            "user_id": test_user_id,
            "session_id": test_session_id,
            "message": "Explain the cardiac cycle to me",
            "mode": "simple"
        }
        response = requests.post(f"{BASE_URL}/tutor/chat", json=payload, timeout=60)
        data = response.json()
        reply = data.get("reply", "")
        # Check for simple mode structure
        passed = (response.status_code == 200 and 
                 len(reply) > 100 and
                 ("plain words" in reply.lower() or "analogy" in reply.lower() or "cardiac" in reply.lower()))
        print_test("Tutor Chat Simple Mode - Claude Sonnet 4.5 (POST /api/tutor/chat)", passed,
                   f"Status: {response.status_code}, Reply length: {len(reply)}, Preview: {reply[:150]}...")
        return passed
    except Exception as e:
        print_test("Tutor Chat Simple Mode - Claude Sonnet 4.5 (POST /api/tutor/chat)", False, f"Error: {str(e)}")
        return False

def test_tutor_chat_med():
    """Test POST /api/tutor/chat in med mode - Claude Sonnet 4.5 via OpenRouter"""
    try:
        payload = {
            "user_id": test_user_id,
            "session_id": test_session_id,
            "message": "What are the phases of the cardiac cycle?",
            "mode": "med"
        }
        response = requests.post(f"{BASE_URL}/tutor/chat", json=payload, timeout=60)
        data = response.json()
        reply = data.get("reply", "")
        # Check for med mode structure
        passed = (response.status_code == 200 and 
                 len(reply) > 100 and
                 ("cardiac" in reply.lower() or "systole" in reply.lower() or "diastole" in reply.lower()))
        print_test("Tutor Chat Med Mode - Claude Sonnet 4.5 (POST /api/tutor/chat)", passed,
                   f"Status: {response.status_code}, Reply length: {len(reply)}, Preview: {reply[:150]}...")
        return passed
    except Exception as e:
        print_test("Tutor Chat Med Mode - Claude Sonnet 4.5 (POST /api/tutor/chat)", False, f"Error: {str(e)}")
        return False

def test_tutor_chat_multiturn():
    """Test multi-turn conversation with same session_id"""
    try:
        # First message
        payload1 = {
            "user_id": test_user_id,
            "session_id": test_session_id,
            "message": "Tell me about preload and afterload",
            "mode": "simple"
        }
        response1 = requests.post(f"{BASE_URL}/tutor/chat", json=payload1, timeout=60)
        data1 = response1.json()
        
        # Second message referencing first
        payload2 = {
            "user_id": test_user_id,
            "session_id": test_session_id,
            "message": "How does this relate to heart failure?",
            "mode": "simple"
        }
        response2 = requests.post(f"{BASE_URL}/tutor/chat", json=payload2, timeout=60)
        data2 = response2.json()
        
        passed = (response1.status_code == 200 and response2.status_code == 200 and
                 len(data1.get("reply", "")) > 50 and len(data2.get("reply", "")) > 50)
        print_test("Tutor Chat Multi-turn (POST /api/tutor/chat)", passed,
                   f"Turn 1 status: {response1.status_code}, Turn 2 status: {response2.status_code}")
        return passed
    except Exception as e:
        print_test("Tutor Chat Multi-turn (POST /api/tutor/chat)", False, f"Error: {str(e)}")
        return False

def test_tutor_history():
    """Test GET /api/tutor/history?session_id=..."""
    try:
        response = requests.get(f"{BASE_URL}/tutor/history?session_id={test_session_id}")
        data = response.json()
        messages = data.get("messages", [])
        # Should have at least 4 messages from previous tests (2 user + 2 assistant from multiturn)
        passed = response.status_code == 200 and len(messages) >= 4
        print_test(f"Tutor History (GET /api/tutor/history)", passed,
                   f"Status: {response.status_code}, Messages count: {len(messages)}")
        return passed
    except Exception as e:
        print_test(f"Tutor History (GET /api/tutor/history)", False, f"Error: {str(e)}")
        return False

def main():
    print("=" * 80)
    print("FITROAI BACKEND API COMPREHENSIVE TEST")
    print("=" * 80)
    print(f"Backend URL: {BASE_URL}")
    print(f"Test User ID: {test_user_id}")
    print(f"Test Session ID: {test_session_id}")
    print("=" * 80)
    print()
    
    results = {}
    
    # 1. Health check
    print("1. HEALTH CHECK")
    print("-" * 80)
    results["health_check"] = test_health_check()
    
    # 2. Topics
    print("2. TOPICS")
    print("-" * 80)
    topics_passed, topics = test_topics_list()
    results["topics_list"] = topics_passed
    
    if topics:
        topic_id = topics[0]["id"]
        results["topic_detail"] = test_topic_detail(topic_id)
        results["topic_explain"] = test_topic_explain(topic_id)
    
    # 3. User
    print("3. USER MANAGEMENT")
    print("-" * 80)
    results["user_onboard"] = test_user_onboard()
    results["user_get"] = test_get_user()
    
    # 4. Quiz
    print("4. QUIZ")
    print("-" * 80)
    quiz_passed, quiz_data = test_quiz_next(topic_id if topics else None)
    results["quiz_next"] = quiz_passed
    if quiz_data and "id" in quiz_data:
        results["quiz_attempt"] = test_quiz_attempt(quiz_data["id"])
    
    # 5. Progress
    print("5. PROGRESS")
    print("-" * 80)
    results["progress"] = test_progress()
    results["progress_summary"] = test_progress_summary()
    
    # 6. Home
    print("6. HOME")
    print("-" * 80)
    results["home"] = test_home()
    
    # 7. Activity
    print("7. ACTIVITY")
    print("-" * 80)
    results["activity_log"] = test_activity_log(topic_id if topics else "test-topic")
    
    # 8. Bookmarks
    print("8. BOOKMARKS")
    print("-" * 80)
    results["bookmarks"] = test_bookmarks()
    
    # 9. Search
    print("9. SEARCH")
    print("-" * 80)
    results["search"] = test_search()
    
    # 10. Subscription
    print("10. SUBSCRIPTION")
    print("-" * 80)
    results["subscription"] = test_subscription_mock()
    
    # 11. Support Chat (GPT-5.2)
    print("11. SUPPORT CHAT (GPT-5.2 via OpenRouter)")
    print("-" * 80)
    results["support_chat"] = test_support_chat()
    
    # 12. Tutor Chat (Claude Sonnet 4.5)
    print("12. TUTOR CHAT (Claude Sonnet 4.5 via OpenRouter)")
    print("-" * 80)
    results["tutor_chat_simple"] = test_tutor_chat_simple()
    results["tutor_chat_med"] = test_tutor_chat_med()
    results["tutor_chat_multiturn"] = test_tutor_chat_multiturn()
    results["tutor_history"] = test_tutor_history()
    
    # Summary
    print("=" * 80)
    print("TEST SUMMARY")
    print("=" * 80)
    total = len(results)
    passed = sum(1 for v in results.values() if v)
    failed = total - passed
    
    print(f"Total Tests: {total}")
    print(f"Passed: {passed}")
    print(f"Failed: {failed}")
    print(f"Success Rate: {(passed/total)*100:.1f}%")
    print()
    
    if failed > 0:
        print("Failed Tests:")
        for test_name, result in results.items():
            if not result:
                print(f"  ❌ {test_name}")
    
    print("=" * 80)
    
    return passed == total

if __name__ == "__main__":
    success = main()
    exit(0 if success else 1)
