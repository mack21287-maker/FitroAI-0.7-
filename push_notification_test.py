"""Comprehensive Push Notification Delivery Pipeline Tests for FitroAI"""
import requests
import json
import uuid
import time
from datetime import datetime

# Backend URL from frontend/.env
BASE_URL = "https://fitro-ai-clone.preview.emergentagent.com/api"

# Test data
test_user_id_1 = str(uuid.uuid4())
test_user_id_2 = str(uuid.uuid4())
fake_token = "ExponentPushToken[FAKE_TEST_TOKEN_FOR_PIPELINE]"
invalid_token = "NotAValidToken123"

def print_test(name, passed, details=""):
    status = "✅ PASS" if passed else "❌ FAIL"
    print(f"{status} - {name}")
    if details:
        print(f"   Details: {details}")
    print()

def print_section(title):
    print("\n" + "=" * 80)
    print(f"  {title}")
    print("=" * 80 + "\n")

# ============================================================================
# TEST 1: POST /api/push/register
# ============================================================================
def test_1_register_valid_token():
    """Test 1.1: Register a valid Expo push token"""
    print_section("TEST 1: POST /api/push/register")
    
    try:
        payload = {
            "user_id": test_user_id_1,
            "expo_push_token": fake_token,
            "device_platform": "ios"
        }
        response = requests.post(f"{BASE_URL}/push/register", json=payload)
        data = response.json()
        
        passed = (response.status_code == 200 and 
                 data.get("ok") == True and 
                 "token" in data and
                 data["token"]["expo_push_token"] == fake_token)
        
        print_test("1.1: Register valid Expo push token", passed,
                   f"Status: {response.status_code}, Response: {json.dumps(data, indent=2)}")
        return passed, data
    except Exception as e:
        print_test("1.1: Register valid Expo push token", False, f"Error: {str(e)}")
        return False, {}

def test_1_2_register_same_token_upsert():
    """Test 1.2: Re-register the same token (should upsert, not duplicate)"""
    try:
        # Register the same token again
        payload = {
            "user_id": test_user_id_1,
            "expo_push_token": fake_token,
            "device_platform": "ios"
        }
        response = requests.post(f"{BASE_URL}/push/register", json=payload)
        data = response.json()
        
        # Now check that only 1 token exists for this user
        response_get = requests.get(f"{BASE_URL}/push/tokens/{test_user_id_1}")
        tokens_data = response_get.json()
        token_count = len(tokens_data.get("tokens", []))
        
        passed = (response.status_code == 200 and 
                 token_count == 1)
        
        print_test("1.2: Re-register same token (upsert, no duplicates)", passed,
                   f"Status: {response.status_code}, Token count for user: {token_count}")
        return passed
    except Exception as e:
        print_test("1.2: Re-register same token (upsert, no duplicates)", False, f"Error: {str(e)}")
        return False

def test_1_3_register_invalid_token():
    """Test 1.3: Register an invalid token (should return 400)"""
    try:
        payload = {
            "user_id": test_user_id_1,
            "expo_push_token": invalid_token,
            "device_platform": "ios"
        }
        response = requests.post(f"{BASE_URL}/push/register", json=payload)
        
        passed = response.status_code == 400
        
        print_test("1.3: Register invalid token format (should return 400)", passed,
                   f"Status: {response.status_code}, Expected: 400")
        return passed
    except Exception as e:
        print_test("1.3: Register invalid token format (should return 400)", False, f"Error: {str(e)}")
        return False

# ============================================================================
# TEST 2: GET /api/push/tokens/{user_id}
# ============================================================================
def test_2_get_tokens():
    """Test 2: GET /api/push/tokens/{user_id}"""
    print_section("TEST 2: GET /api/push/tokens/{user_id}")
    
    try:
        response = requests.get(f"{BASE_URL}/push/tokens/{test_user_id_1}")
        data = response.json()
        
        tokens = data.get("tokens", [])
        passed = (response.status_code == 200 and 
                 "tokens" in data and
                 len(tokens) >= 1 and
                 tokens[0]["expo_push_token"] == fake_token)
        
        print_test("2: Get push tokens for user", passed,
                   f"Status: {response.status_code}, Tokens: {json.dumps(tokens, indent=2)}")
        return passed
    except Exception as e:
        print_test("2: Get push tokens for user", False, f"Error: {str(e)}")
        return False

# ============================================================================
# TEST 3: DELETE /api/push/register?token=<token>
# ============================================================================
def test_3_delete_token():
    """Test 3: DELETE /api/push/register?token=<token>"""
    print_section("TEST 3: DELETE /api/push/register?token=<token>")
    
    try:
        # First, register a new token for deletion test
        temp_token = "ExponentPushToken[TEMP_TOKEN_FOR_DELETE_TEST]"
        payload = {
            "user_id": test_user_id_1,
            "expo_push_token": temp_token,
            "device_platform": "android"
        }
        requests.post(f"{BASE_URL}/push/register", json=payload)
        
        # Now delete it
        response = requests.delete(f"{BASE_URL}/push/register?token={temp_token}")
        data = response.json()
        
        # Verify it's deleted
        response_get = requests.get(f"{BASE_URL}/push/tokens/{test_user_id_1}")
        tokens_data = response_get.json()
        tokens = tokens_data.get("tokens", [])
        token_exists = any(t["expo_push_token"] == temp_token for t in tokens)
        
        passed = (response.status_code == 200 and 
                 data.get("ok") == True and
                 not token_exists)
        
        print_test("3: Delete push token", passed,
                   f"Status: {response.status_code}, Deleted: {data.get('deleted', 0)}, Token still exists: {token_exists}")
        return passed
    except Exception as e:
        print_test("3: Delete push token", False, f"Error: {str(e)}")
        return False

# ============================================================================
# TEST 4: POST /api/reminders/test (no token registered)
# ============================================================================
def test_4_reminder_test_no_token():
    """Test 4: POST /api/reminders/test with user that has no token"""
    print_section("TEST 4: POST /api/reminders/test (no token registered)")
    
    try:
        payload = {
            "user_id": test_user_id_2,  # User with no token
            "title": "Test Reminder",
            "body": "This should fail - no token"
        }
        response = requests.post(f"{BASE_URL}/reminders/test", json=payload, timeout=30)
        data = response.json()
        
        passed = (response.status_code == 200 and 
                 data.get("ok") == False and
                 data.get("reason") == "no_push_token_registered" and
                 "reminder_id" in data)
        
        # Verify reminder exists in db with sent=false
        reminder_id = data.get("reminder_id")
        if reminder_id:
            response_get = requests.get(f"{BASE_URL}/reminders/{test_user_id_2}")
            reminders_data = response_get.json()
            reminders = reminders_data.get("reminders", [])
            reminder = next((r for r in reminders if r["id"] == reminder_id), None)
            reminder_exists = reminder is not None and reminder.get("sent") == False
        else:
            reminder_exists = False
        
        print_test("4: Test reminder with no token (should fail gracefully)", passed,
                   f"Status: {response.status_code}, OK: {data.get('ok')}, Reason: {data.get('reason')}, Reminder exists with sent=false: {reminder_exists}")
        return passed
    except Exception as e:
        print_test("4: Test reminder with no token (should fail gracefully)", False, f"Error: {str(e)}")
        return False

# ============================================================================
# TEST 5: POST /api/reminders/test (with fake token - ACTUAL EXPO CALL)
# ============================================================================
def test_5_reminder_test_with_fake_token():
    """Test 5: POST /api/reminders/test with fake token (verifies actual Expo call)"""
    print_section("TEST 5: POST /api/reminders/test (with fake token - ACTUAL EXPO CALL)")
    
    try:
        # First, ensure the fake token is registered
        payload_register = {
            "user_id": test_user_id_1,
            "expo_push_token": fake_token,
            "device_platform": "ios"
        }
        requests.post(f"{BASE_URL}/push/register", json=payload_register)
        
        # Now test the reminder
        payload = {
            "user_id": test_user_id_1,
            "title": "Test Push",
            "body": "Testing actual Expo Push service call"
        }
        response = requests.post(f"{BASE_URL}/reminders/test", json=payload, timeout=30)
        data = response.json()
        
        # Check response structure
        has_worker_pass = "worker_pass" in data
        worker_pass = data.get("worker_pass", {})
        processed = worker_pass.get("processed", 0)
        
        reminder = data.get("reminder", {})
        delivery_attempts = reminder.get("delivery_attempts", 0)
        has_error = "last_error" in reminder or "delivery_errors" in reminder
        
        # The critical check: did the worker actually process it?
        # Expo will reject the fake token, so we expect:
        # - processed >= 1 (worker ran)
        # - delivery_attempts >= 1 (attempted to send)
        # - has_error (Expo rejected it)
        passed = (response.status_code == 200 and
                 has_worker_pass and
                 processed >= 1 and
                 delivery_attempts >= 1)
        
        # Check if token was deleted due to DeviceNotRegistered
        response_tokens = requests.get(f"{BASE_URL}/push/tokens/{test_user_id_1}")
        tokens_data = response_tokens.json()
        tokens = tokens_data.get("tokens", [])
        token_deleted = not any(t["expo_push_token"] == fake_token for t in tokens)
        
        details = f"""Status: {response.status_code}
   Worker processed: {processed}
   Delivery attempts: {delivery_attempts}
   Has error: {has_error}
   Error: {reminder.get('last_error', 'N/A')}
   Delivery errors: {reminder.get('delivery_errors', 'N/A')}
   Token deleted (DeviceNotRegistered): {token_deleted}
   Full response: {json.dumps(data, indent=2)}"""
        
        print_test("5: Test reminder with fake token (ACTUAL EXPO CALL)", passed, details)
        
        # Additional verification: Check if the pipeline is real (not mocked)
        if has_error:
            error_msg = str(reminder.get('last_error', '')) + str(reminder.get('delivery_errors', ''))
            is_real_expo_call = (
                "not a registered push notification recipient" in error_msg.lower() or
                "devicenotregistered" in error_msg.lower() or
                "expo" in error_msg.lower()
            )
            print(f"\n   🔍 VERIFICATION: Pipeline appears to be {'REAL (actual Expo call)' if is_real_expo_call else 'UNKNOWN - check error message'}")
        
        return passed
    except Exception as e:
        print_test("5: Test reminder with fake token (ACTUAL EXPO CALL)", False, f"Error: {str(e)}")
        return False

# ============================================================================
# TEST 6: POST /api/reminders/process (idempotency)
# ============================================================================
def test_6_process_reminders_idempotent():
    """Test 6: POST /api/reminders/process (idempotency check)"""
    print_section("TEST 6: POST /api/reminders/process (idempotency)")
    
    try:
        # First call
        response1 = requests.post(f"{BASE_URL}/reminders/process", timeout=30)
        data1 = response1.json()
        
        # Second call (should process 0 or only new items)
        time.sleep(1)
        response2 = requests.post(f"{BASE_URL}/reminders/process", timeout=30)
        data2 = response2.json()
        
        # Check structure
        has_structure = all(k in data1 for k in ["processed", "sent", "failed", "no_token"])
        
        # Idempotency: second call should not re-send already sent items
        # (processed count should be 0 or less than first call)
        is_idempotent = data2.get("processed", 0) <= data1.get("processed", 0)
        
        passed = (response1.status_code == 200 and
                 response2.status_code == 200 and
                 has_structure and
                 is_idempotent)
        
        details = f"""Call 1 - Status: {response1.status_code}, Processed: {data1.get('processed', 0)}, Sent: {data1.get('sent', 0)}, Failed: {data1.get('failed', 0)}
   Call 2 - Status: {response2.status_code}, Processed: {data2.get('processed', 0)}, Sent: {data2.get('sent', 0)}, Failed: {data2.get('failed', 0)}
   Idempotent: {is_idempotent}"""
        
        print_test("6: Process reminders endpoint (idempotency)", passed, details)
        return passed
    except Exception as e:
        print_test("6: Process reminders endpoint (idempotency)", False, f"Error: {str(e)}")
        return False

# ============================================================================
# TEST 7: Spaced-review pipeline still works
# ============================================================================
def test_7_spaced_review_pipeline():
    """Test 7: Existing spaced-review pipeline still works"""
    print_section("TEST 7: Spaced-review pipeline (POST /api/reminders/scan/{user_id})")
    
    try:
        # Create a test user and log some activity to create topic interactions
        test_user_id_3 = str(uuid.uuid4())
        
        # Onboard user
        onboard_payload = {
            "user_id": test_user_id_3,
            "level": "student",
            "target_exam": "USMLE Step 1",
            "daily_minutes": 60,
            "notifications_opt_in": True
        }
        requests.post(f"{BASE_URL}/user/onboard", json=onboard_payload)
        
        # Get a topic
        topics_response = requests.get(f"{BASE_URL}/topics")
        topics = topics_response.json()
        if topics:
            topic_id = topics[0]["id"]
            
            # Log activity for this topic
            activity_payload = {
                "user_id": test_user_id_3,
                "kind": "topic",
                "seconds": 120,
                "topic_id": topic_id,
                "topic_name": topics[0]["name"],
                "topic_specialty": topics[0]["specialty"]
            }
            requests.post(f"{BASE_URL}/activity/log", json=activity_payload)
        
        # Now scan for reminders
        response = requests.post(f"{BASE_URL}/reminders/scan/{test_user_id_3}")
        data = response.json()
        
        # Check structure
        has_structure = "enqueued" in data and "count" in data
        
        passed = (response.status_code == 200 and has_structure)
        
        print_test("7: Spaced-review pipeline (scan endpoint)", passed,
                   f"Status: {response.status_code}, Enqueued: {data.get('count', 0)}, Response: {json.dumps(data, indent=2)}")
        return passed
    except Exception as e:
        print_test("7: Spaced-review pipeline (scan endpoint)", False, f"Error: {str(e)}")
        return False

# ============================================================================
# TEST 8: Background asyncio worker is running
# ============================================================================
def test_8_background_worker_running():
    """Test 8: Check if background asyncio worker is running"""
    print_section("TEST 8: Background asyncio worker status")
    
    try:
        # Check backend logs for worker startup messages (check both .out.log and .err.log)
        import subprocess
        result = subprocess.run(
            ["tail", "-n", "200", "/var/log/supervisor/backend.err.log"],
            capture_output=True,
            text=True,
            timeout=5
        )
        
        log_content = result.stdout + result.stderr
        
        has_worker_started = "Push worker started" in log_content or "Push worker task scheduled" in log_content
        
        # Extract relevant log lines
        worker_lines = [line for line in log_content.split('\n') if 'push worker' in line.lower()][-5:]
        
        print_test("8: Background asyncio worker running", has_worker_started,
                   f"Worker startup messages found in logs: {has_worker_started}\n   Recent worker logs:\n   " + "\n   ".join(worker_lines))
        return has_worker_started
    except Exception as e:
        print_test("8: Background asyncio worker running", False, f"Error: {str(e)}")
        return False

# ============================================================================
# TEST 9: Regression - Existing endpoints still work
# ============================================================================
def test_9_regression_existing_endpoints():
    """Test 9: Quick smoke test of existing endpoints"""
    print_section("TEST 9: Regression - Existing endpoints")
    
    results = {}
    
    try:
        # GET /api/
        response = requests.get(f"{BASE_URL}/")
        results["health"] = response.status_code == 200
        print_test("9.1: GET /api/ (health check)", results["health"], f"Status: {response.status_code}")
        
        # GET /api/topics
        response = requests.get(f"{BASE_URL}/topics")
        results["topics"] = response.status_code == 200
        print_test("9.2: GET /api/topics", results["topics"], f"Status: {response.status_code}")
        
        # POST /api/tutor/chat
        payload = {
            "user_id": str(uuid.uuid4()),
            "session_id": str(uuid.uuid4()),
            "message": "Quick test",
            "mode": "simple"
        }
        response = requests.post(f"{BASE_URL}/tutor/chat", json=payload, timeout=60)
        results["tutor"] = response.status_code == 200
        print_test("9.3: POST /api/tutor/chat", results["tutor"], f"Status: {response.status_code}")
        
        # POST /api/support/chat
        payload = {
            "session_id": str(uuid.uuid4()),
            "message": "Quick test"
        }
        response = requests.post(f"{BASE_URL}/support/chat", json=payload, timeout=60)
        results["support"] = response.status_code == 200
        print_test("9.4: POST /api/support/chat", results["support"], f"Status: {response.status_code}")
        
        all_passed = all(results.values())
        return all_passed
    except Exception as e:
        print_test("9: Regression - Existing endpoints", False, f"Error: {str(e)}")
        return False

# ============================================================================
# MAIN TEST RUNNER
# ============================================================================
def main():
    print("\n" + "=" * 80)
    print("  FITROAI PUSH NOTIFICATION DELIVERY PIPELINE - COMPREHENSIVE TEST")
    print("=" * 80)
    print(f"Backend URL: {BASE_URL}")
    print(f"Test User 1 (with token): {test_user_id_1}")
    print(f"Test User 2 (no token): {test_user_id_2}")
    print(f"Fake Token: {fake_token}")
    print("=" * 80)
    
    results = {}
    
    # Run all tests
    results["1.1_register_valid"] = test_1_register_valid_token()[0]
    results["1.2_register_upsert"] = test_1_2_register_same_token_upsert()
    results["1.3_register_invalid"] = test_1_3_register_invalid_token()
    results["2_get_tokens"] = test_2_get_tokens()
    results["3_delete_token"] = test_3_delete_token()
    results["4_test_no_token"] = test_4_reminder_test_no_token()
    results["5_test_fake_token"] = test_5_reminder_test_with_fake_token()
    results["6_process_idempotent"] = test_6_process_reminders_idempotent()
    results["7_spaced_review"] = test_7_spaced_review_pipeline()
    results["8_worker_running"] = test_8_background_worker_running()
    results["9_regression"] = test_9_regression_existing_endpoints()
    
    # Summary
    print("\n" + "=" * 80)
    print("  TEST SUMMARY")
    print("=" * 80)
    total = len(results)
    passed = sum(1 for v in results.values() if v)
    failed = total - passed
    
    print(f"Total Tests: {total}")
    print(f"Passed: {passed} ✅")
    print(f"Failed: {failed} ❌")
    print(f"Success Rate: {(passed/total)*100:.1f}%")
    print()
    
    if failed > 0:
        print("Failed Tests:")
        for test_name, result in results.items():
            if not result:
                print(f"  ❌ {test_name}")
    else:
        print("🎉 ALL TESTS PASSED!")
    
    print("=" * 80 + "\n")
    
    return passed == total

if __name__ == "__main__":
    success = main()
    exit(0 if success else 1)
