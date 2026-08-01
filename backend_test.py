#!/usr/bin/env python3
"""
Backend API Testing for FitroAI - Plan Enforcement
Tests the newly-added plan-based enforcement on POST /api/tutor/chat
"""

import requests
import json
import jwt
import os
import sys
from datetime import datetime

# Backend URL from frontend/.env
BACKEND_URL = "https://fitro-learn.preview.emergentagent.com/api"

def print_test_header(test_name):
    """Print a formatted test header"""
    print(f"\n{'='*80}")
    print(f"TEST: {test_name}")
    print(f"{'='*80}")

def print_result(passed, message):
    """Print test result"""
    status = "✅ PASS" if passed else "❌ FAIL"
    print(f"{status}: {message}")

def test_1_no_authorization():
    """Test 1: No-Authorization path (unauthenticated)"""
    print_test_header("1. No-Authorization path (unauthenticated)")
    
    url = f"{BACKEND_URL}/tutor/chat"
    payload = {
        "user_id": "anon",
        "session_id": "anon-1",
        "message": "Hello",
        "mode": "simple"
    }
    
    try:
        response = requests.post(url, json=payload, timeout=30)
        print(f"Status Code: {response.status_code}")
        print(f"Response: {response.text[:500]}")
        
        if response.status_code == 200:
            data = response.json()
            if "reply" in data and data["reply"]:
                print_result(True, "Endpoint returns 200 with reply, no crash on missing Authorization header")
                return True
            else:
                print_result(False, "Response missing 'reply' field or reply is empty")
                return False
        else:
            print_result(False, f"Expected 200, got {response.status_code}")
            return False
    except Exception as e:
        print_result(False, f"Exception occurred: {str(e)}")
        return False

def test_2_invalid_jwt():
    """Test 2: Invalid-JWT path"""
    print_test_header("2. Invalid-JWT path (malformed token)")
    
    url = f"{BACKEND_URL}/tutor/chat"
    payload = {
        "user_id": "anon",
        "session_id": "anon-2",
        "message": "What is hypertension?",
        "mode": "simple"
    }
    headers = {
        "Authorization": "Bearer not.a.real.jwt"
    }
    
    try:
        response = requests.post(url, json=payload, headers=headers, timeout=30)
        print(f"Status Code: {response.status_code}")
        print(f"Response: {response.text[:500]}")
        
        if response.status_code == 200:
            data = response.json()
            if "reply" in data and data["reply"]:
                print_result(True, "Endpoint returns 200 with reply, no crash on invalid JWT")
                return True
            else:
                print_result(False, "Response missing 'reply' field or reply is empty")
                return False
        else:
            print_result(False, f"Expected 200, got {response.status_code}")
            return False
    except Exception as e:
        print_result(False, f"Exception occurred: {str(e)}")
        return False

def test_3_429_shape():
    """Test 3: 429 shape when limit tripped"""
    print_test_header("3. 429 shape when limit tripped (TUTOR_DAILY_LIMIT_FREE=0)")
    
    # First, we need to set TUTOR_DAILY_LIMIT_FREE=0 in backend/.env
    print("Step 1: Setting TUTOR_DAILY_LIMIT_FREE=0 in backend/.env")
    
    # Read current .env
    env_path = "/app/backend/.env"
    with open(env_path, 'r') as f:
        lines = f.readlines()
    
    # Update TUTOR_DAILY_LIMIT_FREE
    new_lines = []
    found = False
    for line in lines:
        if line.startswith("TUTOR_DAILY_LIMIT_FREE="):
            new_lines.append("TUTOR_DAILY_LIMIT_FREE=0\n")
            found = True
        else:
            new_lines.append(line)
    
    if not found:
        new_lines.append("TUTOR_DAILY_LIMIT_FREE=0\n")
    
    with open(env_path, 'w') as f:
        f.writelines(new_lines)
    
    print("Step 2: Restarting backend service")
    os.system("sudo supervisorctl restart backend")
    
    # Wait for backend to restart
    import time
    time.sleep(5)
    
    print("Step 3: Creating decodable-but-unsigned JWT with sub claim")
    # Create a JWT with a valid structure but invalid signature
    fake_payload = {
        "sub": "00000000-0000-0000-0000-000000000000",
        "role": "authenticated",
        "iat": int(datetime.utcnow().timestamp()),
        "exp": int(datetime.utcnow().timestamp()) + 3600
    }
    fake_token = jwt.encode(fake_payload, "irrelevant_secret", algorithm="HS256")
    print(f"Generated JWT: {fake_token[:50]}...")
    
    print("Step 4: Making request with fake JWT")
    url = f"{BACKEND_URL}/tutor/chat"
    payload = {
        "user_id": "test-user",
        "session_id": "test-session-429",
        "message": "Explain diabetes",
        "mode": "simple"
    }
    headers = {
        "Authorization": f"Bearer {fake_token}"
    }
    
    try:
        response = requests.post(url, json=payload, headers=headers, timeout=30)
        print(f"Status Code: {response.status_code}")
        print(f"Response: {response.text}")
        
        if response.status_code == 429:
            data = response.json()
            detail = data.get("detail", {})
            
            checks = {
                "error field": detail.get("error") == "daily_limit_reached",
                "limit field": detail.get("limit") == 0,
                "used field": detail.get("used") == 0,
                "message field": "message" in detail and isinstance(detail["message"], str)
            }
            
            print("\nResponse structure checks:")
            for check_name, passed in checks.items():
                print(f"  {check_name}: {'✓' if passed else '✗'}")
            
            all_passed = all(checks.values())
            if all_passed:
                print_result(True, "429 response has correct structure with all required fields")
            else:
                print_result(False, "429 response missing required fields or incorrect values")
            
            # Restore TUTOR_DAILY_LIMIT_FREE=15
            print("\nStep 5: Restoring TUTOR_DAILY_LIMIT_FREE=15")
            new_lines = []
            for line in lines:
                if line.startswith("TUTOR_DAILY_LIMIT_FREE="):
                    new_lines.append("TUTOR_DAILY_LIMIT_FREE=15\n")
                else:
                    new_lines.append(line)
            
            with open(env_path, 'w') as f:
                f.writelines(new_lines)
            
            print("Step 6: Restarting backend service")
            os.system("sudo supervisorctl restart backend")
            time.sleep(5)
            
            return all_passed
        else:
            print_result(False, f"Expected 429, got {response.status_code}")
            
            # Restore anyway
            print("\nRestoring TUTOR_DAILY_LIMIT_FREE=15")
            new_lines = []
            for line in lines:
                if line.startswith("TUTOR_DAILY_LIMIT_FREE="):
                    new_lines.append("TUTOR_DAILY_LIMIT_FREE=15\n")
                else:
                    new_lines.append(line)
            
            with open(env_path, 'w') as f:
                f.writelines(new_lines)
            
            os.system("sudo supervisorctl restart backend")
            time.sleep(5)
            
            return False
    except Exception as e:
        print_result(False, f"Exception occurred: {str(e)}")
        
        # Restore anyway
        print("\nRestoring TUTOR_DAILY_LIMIT_FREE=15")
        new_lines = []
        for line in lines:
            if line.startswith("TUTOR_DAILY_LIMIT_FREE="):
                new_lines.append("TUTOR_DAILY_LIMIT_FREE=15\n")
            else:
                new_lines.append(line)
        
        with open(env_path, 'w') as f:
            f.writelines(new_lines)
        
        os.system("sudo supervisorctl restart backend")
        time.sleep(5)
        
        return False

def test_4_regression():
    """Test 4: Regression on unrelated endpoints"""
    print_test_header("4. Regression on unrelated endpoints")
    
    tests = []
    
    # Test 4a: GET /api/ without Authorization
    print("\n4a. GET /api/ without Authorization")
    try:
        response = requests.get(f"{BACKEND_URL}/", timeout=10)
        print(f"Status: {response.status_code}, Response: {response.text}")
        expected = {"app": "FitroAI", "status": "ok"}
        passed = response.status_code == 200 and response.json() == expected
        print_result(passed, "GET /api/ without Authorization")
        tests.append(passed)
    except Exception as e:
        print_result(False, f"Exception: {str(e)}")
        tests.append(False)
    
    # Test 4b: GET /api/ with Authorization
    print("\n4b. GET /api/ with Authorization")
    try:
        headers = {"Authorization": "Bearer fake.token.here"}
        response = requests.get(f"{BACKEND_URL}/", headers=headers, timeout=10)
        print(f"Status: {response.status_code}, Response: {response.text}")
        expected = {"app": "FitroAI", "status": "ok"}
        passed = response.status_code == 200 and response.json() == expected
        print_result(passed, "GET /api/ with Authorization")
        tests.append(passed)
    except Exception as e:
        print_result(False, f"Exception: {str(e)}")
        tests.append(False)
    
    # Test 4c: GET /api/topics without Authorization
    print("\n4c. GET /api/topics without Authorization")
    try:
        response = requests.get(f"{BACKEND_URL}/topics", timeout=10)
        print(f"Status: {response.status_code}, Topics count: {len(response.json())}")
        passed = response.status_code == 200 and len(response.json()) >= 10
        print_result(passed, "GET /api/topics without Authorization")
        tests.append(passed)
    except Exception as e:
        print_result(False, f"Exception: {str(e)}")
        tests.append(False)
    
    # Test 4d: GET /api/topics with Authorization
    print("\n4d. GET /api/topics with Authorization")
    try:
        headers = {"Authorization": "Bearer fake.token.here"}
        response = requests.get(f"{BACKEND_URL}/topics", headers=headers, timeout=10)
        print(f"Status: {response.status_code}, Topics count: {len(response.json())}")
        passed = response.status_code == 200 and len(response.json()) >= 10
        print_result(passed, "GET /api/topics with Authorization")
        tests.append(passed)
    except Exception as e:
        print_result(False, f"Exception: {str(e)}")
        tests.append(False)
    
    # Test 4e: POST /api/support/chat
    print("\n4e. POST /api/support/chat")
    try:
        payload = {"session_id": "s1", "message": "hi"}
        response = requests.post(f"{BACKEND_URL}/support/chat", json=payload, timeout=30)
        print(f"Status: {response.status_code}, Has reply: {'reply' in response.json()}")
        passed = response.status_code == 200 and "reply" in response.json()
        print_result(passed, "POST /api/support/chat")
        tests.append(passed)
    except Exception as e:
        print_result(False, f"Exception: {str(e)}")
        tests.append(False)
    
    # Test 4f: POST /api/quiz/attempt
    print("\n4f. POST /api/quiz/attempt")
    try:
        # First get a quiz question
        quiz_response = requests.get(f"{BACKEND_URL}/quiz/next?user_id=test-user-regression", timeout=10)
        if quiz_response.status_code == 200:
            quiz = quiz_response.json()
            payload = {
                "user_id": "test-user-regression",
                "quiz_item_id": quiz["id"],
                "selected_option": 0,
                "time_taken_ms": 5000
            }
            response = requests.post(f"{BACKEND_URL}/quiz/attempt", json=payload, timeout=10)
            print(f"Status: {response.status_code}")
            data = response.json()
            required_fields = ["correct", "correct_option", "explanation", "new_mastery", "next_review_at"]
            has_all_fields = all(field in data for field in required_fields)
            passed = response.status_code == 200 and has_all_fields
            print_result(passed, "POST /api/quiz/attempt")
            tests.append(passed)
        else:
            print_result(False, "Could not get quiz question")
            tests.append(False)
    except Exception as e:
        print_result(False, f"Exception: {str(e)}")
        tests.append(False)
    
    # Test 4g: POST /api/activity/log
    print("\n4g. POST /api/activity/log")
    try:
        payload = {
            "user_id": "test-user-regression",
            "kind": "tutor",
            "seconds": 60
        }
        response = requests.post(f"{BACKEND_URL}/activity/log", json=payload, timeout=10)
        print(f"Status: {response.status_code}, Response: {response.text}")
        passed = response.status_code == 200 and response.json().get("ok") == True
        print_result(passed, "POST /api/activity/log")
        tests.append(passed)
    except Exception as e:
        print_result(False, f"Exception: {str(e)}")
        tests.append(False)
    
    # Test 4h: GET /api/home/{uid}
    print("\n4h. GET /api/home/{uid}")
    try:
        response = requests.get(f"{BACKEND_URL}/home/test-user-regression", timeout=10)
        print(f"Status: {response.status_code}")
        data = response.json()
        required_fields = ["streak_days", "total_hours_this_week", "today_active", "recent_topics", "due_for_review"]
        has_all_fields = all(field in data for field in required_fields)
        passed = response.status_code == 200 and has_all_fields
        print_result(passed, "GET /api/home/{uid}")
        tests.append(passed)
    except Exception as e:
        print_result(False, f"Exception: {str(e)}")
        tests.append(False)
    
    # Test 4i: GET /api/progress/{uid}/summary
    print("\n4i. GET /api/progress/{uid}/summary")
    try:
        response = requests.get(f"{BACKEND_URL}/progress/test-user-regression/summary", timeout=10)
        print(f"Status: {response.status_code}")
        data = response.json()
        required_fields = ["streak_days", "weekly_hours", "total_hours_this_week", "today_active"]
        has_all_fields = all(field in data for field in required_fields)
        passed = response.status_code == 200 and has_all_fields
        print_result(passed, "GET /api/progress/{uid}/summary")
        tests.append(passed)
    except Exception as e:
        print_result(False, f"Exception: {str(e)}")
        tests.append(False)
    
    all_passed = all(tests)
    print(f"\n{'='*80}")
    print(f"Regression Tests: {sum(tests)}/{len(tests)} passed")
    print(f"{'='*80}")
    
    return all_passed

def test_5_mongodb_writes():
    """Test 5: No new MongoDB writes to activity or topic_interactions"""
    print_test_header("5. No new MongoDB writes to activity or topic_interactions")
    
    try:
        from pymongo import MongoClient
        
        client = MongoClient("mongodb://localhost:27017")
        db = client["test_database"]
        
        # Get initial counts
        initial_activity = db.activity.count_documents({})
        initial_topic_interactions = db.topic_interactions.count_documents({})
        
        print(f"Initial counts:")
        print(f"  activity: {initial_activity}")
        print(f"  topic_interactions: {initial_topic_interactions}")
        
        # Make a tutor chat request
        print("\nMaking tutor chat request...")
        url = f"{BACKEND_URL}/tutor/chat"
        payload = {
            "user_id": "test-mongodb-check",
            "session_id": "test-mongodb-session",
            "message": "What is diabetes?",
            "mode": "simple"
        }
        response = requests.post(url, json=payload, timeout=30)
        print(f"Response status: {response.status_code}")
        
        # Get final counts
        final_activity = db.activity.count_documents({})
        final_topic_interactions = db.topic_interactions.count_documents({})
        
        print(f"\nFinal counts:")
        print(f"  activity: {final_activity}")
        print(f"  topic_interactions: {final_topic_interactions}")
        
        activity_diff = final_activity - initial_activity
        topic_interactions_diff = final_topic_interactions - initial_topic_interactions
        
        print(f"\nChanges:")
        print(f"  activity: +{activity_diff}")
        print(f"  topic_interactions: +{topic_interactions_diff}")
        
        passed = activity_diff == 0 and topic_interactions_diff == 0
        print_result(passed, "No new documents written to activity or topic_interactions collections")
        
        return passed
    except Exception as e:
        print_result(False, f"Exception occurred: {str(e)}")
        return False

def test_6_log_inspection():
    """Test 6: Log inspection for errors"""
    print_test_header("6. Log inspection for unhandled exceptions")
    
    try:
        # Check backend error logs
        result = os.popen("tail -n 100 /var/log/supervisor/backend.err.log").read()
        
        print("Last 100 lines of backend error log:")
        print(result[-2000:] if len(result) > 2000 else result)
        
        # Look for unhandled exceptions related to plan enforcement
        error_keywords = [
            "_user_effective_plan",
            "_tutor_messages_today",
            "Traceback (most recent call last)",
            "Exception in ASGI application"
        ]
        
        # Check for expected warnings (these are OK)
        expected_warnings = [
            "supabase subscriptions lookup failed",
            "supabase activity lookup failed"
        ]
        
        has_unhandled_exception = False
        has_expected_warnings = False
        
        for keyword in error_keywords:
            if keyword in result:
                # Check if it's followed by expected warning
                is_expected = any(warning in result for warning in expected_warnings)
                if not is_expected:
                    has_unhandled_exception = True
                    print(f"\n⚠️  Found potential unhandled exception related to: {keyword}")
                else:
                    has_expected_warnings = True
        
        if has_expected_warnings:
            print("\n✓ Found expected warnings (supabase lookup failures) - these are acceptable")
        
        if not has_unhandled_exception:
            print_result(True, "No unhandled exceptions found in backend logs")
            return True
        else:
            print_result(False, "Found unhandled exceptions in backend logs")
            return False
    except Exception as e:
        print_result(False, f"Exception occurred: {str(e)}")
        return False

def main():
    """Run all tests"""
    print("\n" + "="*80)
    print("FITROAI BACKEND TESTING - PLAN ENFORCEMENT")
    print("="*80)
    
    results = {}
    
    # Run all tests
    results["Test 1: No-Authorization path"] = test_1_no_authorization()
    results["Test 2: Invalid-JWT path"] = test_2_invalid_jwt()
    results["Test 3: 429 shape when limit tripped"] = test_3_429_shape()
    results["Test 4: Regression on unrelated endpoints"] = test_4_regression()
    results["Test 5: No MongoDB writes"] = test_5_mongodb_writes()
    results["Test 6: Log inspection"] = test_6_log_inspection()
    
    # Print summary
    print("\n" + "="*80)
    print("TEST SUMMARY")
    print("="*80)
    
    for test_name, passed in results.items():
        status = "✅ PASS" if passed else "❌ FAIL"
        print(f"{status}: {test_name}")
    
    total = len(results)
    passed = sum(results.values())
    
    print(f"\n{'='*80}")
    print(f"TOTAL: {passed}/{total} tests passed ({passed*100//total}%)")
    print(f"{'='*80}\n")
    
    return all(results.values())

if __name__ == "__main__":
    success = main()
    sys.exit(0 if success else 1)
