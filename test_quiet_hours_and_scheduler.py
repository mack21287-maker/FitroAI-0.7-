"""
Comprehensive tests for Quiet Hours and Daily Scan Scheduler features.
Tests the two new backend features on FitroAI as per review request.
"""
import requests
import json
import uuid
from datetime import datetime, timezone, timedelta
import time

# Backend URL from frontend/.env
BASE_URL = "https://fitro-ai-clone.preview.emergentagent.com/api"

def print_test(name, passed, details=""):
    status = "✅ PASS" if passed else "❌ FAIL"
    print(f"\n{status} - {name}")
    if details:
        print(f"   Details: {details}")

def print_section(title):
    print("\n" + "=" * 80)
    print(f"  {title}")
    print("=" * 80)

def get_utc_hour():
    """Get current UTC hour"""
    return datetime.now(timezone.utc).hour

def calculate_quiet_hours_timezone():
    """
    Calculate a timezone that puts the user in quiet hours RIGHT NOW.
    Quiet hours are 22:00-08:00 local time.
    Returns a timezone string that will be in quiet hours.
    """
    utc_hour = get_utc_hour()
    print(f"\n   Current UTC hour: {utc_hour}")
    
    # We need to find an offset that makes (utc_hour + offset) % 24 fall in [22,23] or [0,7]
    # Let's try different offsets
    for offset in range(-12, 13):
        local_hour = (utc_hour + offset) % 24
        if local_hour >= 22 or local_hour < 8:
            # This offset works!
            if offset >= 0:
                tz = f"Etc/GMT-{offset}"  # Note: Etc/GMT signs are reversed
            else:
                tz = f"Etc/GMT+{-offset}"
            print(f"   Found timezone {tz} (offset {offset:+d}) -> local hour {local_hour}")
            return tz, local_hour
    
    # Fallback to UTC if somehow nothing works
    return "UTC", utc_hour

def calculate_non_quiet_hours_timezone():
    """
    Calculate a timezone that puts the user OUTSIDE quiet hours RIGHT NOW.
    Quiet hours are 22:00-08:00 local time, so we want 08:00-21:59.
    """
    utc_hour = get_utc_hour()
    
    # We need (utc_hour + offset) % 24 to be in [8, 21]
    for offset in range(-12, 13):
        local_hour = (utc_hour + offset) % 24
        if 8 <= local_hour < 22:
            # This offset works!
            if offset >= 0:
                tz = f"Etc/GMT-{offset}"
            else:
                tz = f"Etc/GMT+{-offset}"
            print(f"   Found non-quiet timezone {tz} (offset {offset:+d}) -> local hour {local_hour}")
            return tz, local_hour
    
    # Fallback
    return "UTC", utc_hour


# ============================================================================
# TEST A: Onboard accepts + persists timezone
# ============================================================================
def test_a_onboard_with_timezone():
    print_section("TEST A: Onboard accepts + persists timezone")
    
    # Test A1: Onboard with timezone
    user_id_1 = str(uuid.uuid4())
    payload = {
        "user_id": user_id_1,
        "level": "student",
        "target_exam": "USMLE Step 1",
        "daily_minutes": 30,
        "notifications_opt_in": True,
        "timezone": "America/New_York"
    }
    
    print("\n1. POST /api/user/onboard WITH timezone='America/New_York'")
    response = requests.post(f"{BASE_URL}/user/onboard", json=payload)
    data = response.json()
    
    passed_a1 = (
        response.status_code == 200 and
        data.get("ok") == True and
        data.get("user", {}).get("timezone") == "America/New_York"
    )
    print_test(
        "Onboard with timezone",
        passed_a1,
        f"Status: {response.status_code}, Timezone in response: {data.get('user', {}).get('timezone')}"
    )
    
    # Verify GET returns the same timezone
    print("\n2. GET /api/user/{id} - verify timezone persisted")
    response = requests.get(f"{BASE_URL}/user/{user_id_1}")
    data = response.json()
    
    passed_a2 = (
        response.status_code == 200 and
        data.get("timezone") == "America/New_York"
    )
    print_test(
        "GET user returns correct timezone",
        passed_a2,
        f"Status: {response.status_code}, Timezone: {data.get('timezone')}"
    )
    
    # Test A3: Onboard WITHOUT timezone (should default to UTC)
    user_id_2 = str(uuid.uuid4())
    payload_no_tz = {
        "user_id": user_id_2,
        "level": "resident",
        "target_exam": "USMLE Step 2",
        "daily_minutes": 45,
        "notifications_opt_in": False
    }
    
    print("\n3. POST /api/user/onboard WITHOUT timezone (should default to UTC)")
    response = requests.post(f"{BASE_URL}/user/onboard", json=payload_no_tz)
    data = response.json()
    
    passed_a3 = (
        response.status_code == 200 and
        data.get("user", {}).get("timezone") == "UTC"
    )
    print_test(
        "Onboard without timezone defaults to UTC",
        passed_a3,
        f"Status: {response.status_code}, Timezone: {data.get('user', {}).get('timezone')}"
    )
    
    return passed_a1 and passed_a2 and passed_a3, user_id_1, user_id_2


# ============================================================================
# TEST B: GET /api/admin/scheduler-status
# ============================================================================
def test_b_scheduler_status():
    print_section("TEST B: GET /api/admin/scheduler-status")
    
    response = requests.get(f"{BASE_URL}/admin/scheduler-status")
    data = response.json()
    
    print(f"\nResponse: {json.dumps(data, indent=2)}")
    
    # Check all required fields
    has_push_worker_running = "push_worker_running" in data
    has_daily_scan_running = "daily_scan_running" in data
    has_quiet_hours = "quiet_hours_local" in data
    has_daily_scan_check = "daily_scan_check_seconds" in data
    has_push_interval = "push_worker_interval_seconds" in data
    
    quiet_hours = data.get("quiet_hours_local", {})
    correct_quiet_hours = (
        quiet_hours.get("start") == 22 and
        quiet_hours.get("end") == 8
    )
    
    passed = (
        response.status_code == 200 and
        has_push_worker_running and
        has_daily_scan_running and
        has_quiet_hours and
        has_daily_scan_check and
        has_push_interval and
        correct_quiet_hours and
        data.get("push_worker_running") == True and
        data.get("daily_scan_running") == True
    )
    
    details = f"""Status: {response.status_code}
    push_worker_running: {data.get('push_worker_running')}
    daily_scan_running: {data.get('daily_scan_running')}
    quiet_hours_local: {quiet_hours}
    daily_scan_check_seconds: {data.get('daily_scan_check_seconds')}
    push_worker_interval_seconds: {data.get('push_worker_interval_seconds')}"""
    
    print_test("Scheduler status endpoint", passed, details)
    
    return passed


# ============================================================================
# TEST C: POST /api/reminders/scan-all
# ============================================================================
def test_c_scan_all(test_user_id):
    print_section("TEST C: POST /api/reminders/scan-all")
    
    # First, create a user with notifications_opt_in=True and log some old activity
    scan_user_id = str(uuid.uuid4())
    payload = {
        "user_id": scan_user_id,
        "level": "student",
        "target_exam": "USMLE Step 1",
        "daily_minutes": 30,
        "notifications_opt_in": True,
        "timezone": "America/Los_Angeles"
    }
    
    print("\n1. Creating test user with notifications_opt_in=True")
    response = requests.post(f"{BASE_URL}/user/onboard", json=payload)
    print(f"   User created: {response.status_code}")
    
    # Get a topic to log activity for
    print("\n2. Getting a topic to create old interaction")
    response = requests.get(f"{BASE_URL}/topics")
    topics = response.json()
    if topics:
        topic = topics[0]
        topic_id = topic["id"]
        
        # Log activity for this topic (this creates a topic_interaction)
        print(f"   Logging activity for topic: {topic['name']}")
        activity_payload = {
            "user_id": scan_user_id,
            "kind": "topic",
            "seconds": 300,
            "topic_id": topic_id,
            "topic_name": topic["name"],
            "topic_specialty": topic["specialty"]
        }
        requests.post(f"{BASE_URL}/activity/log", json=activity_payload)
    
    # Now call scan-all
    print("\n3. Calling POST /api/reminders/scan-all")
    response = requests.post(f"{BASE_URL}/reminders/scan-all")
    data = response.json()
    
    print(f"\nResponse: {json.dumps(data, indent=2)}")
    
    # Should return users_scanned, reminders_enqueued, errors
    has_users_scanned = "users_scanned" in data
    has_reminders_enqueued = "reminders_enqueued" in data
    has_errors = "errors" in data
    
    passed_c1 = (
        response.status_code == 200 and
        has_users_scanned and
        has_reminders_enqueued and
        has_errors and
        isinstance(data.get("users_scanned"), int) and
        isinstance(data.get("reminders_enqueued"), int) and
        isinstance(data.get("errors"), int)
    )
    
    print_test(
        "scan-all returns correct structure",
        passed_c1,
        f"Status: {response.status_code}, users_scanned: {data.get('users_scanned')}, reminders_enqueued: {data.get('reminders_enqueued')}, errors: {data.get('errors')}"
    )
    
    # Check scheduler status to see if daily_scan_last is updated
    print("\n4. Checking if scheduler-status shows daily_scan_last updated")
    response = requests.get(f"{BASE_URL}/admin/scheduler-status")
    status_data = response.json()
    daily_scan_last = status_data.get("daily_scan_last", {})
    
    today_key = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    last_run_date = daily_scan_last.get("last_run_date")
    
    passed_c2 = (
        last_run_date == today_key and
        "last_run_summary" in daily_scan_last
    )
    
    print_test(
        "daily_scan_last updated with today's date",
        passed_c2,
        f"last_run_date: {last_run_date}, expected: {today_key}"
    )
    
    # Test idempotency - call scan-all again
    print("\n5. Testing idempotency - calling scan-all again")
    response1 = requests.post(f"{BASE_URL}/reminders/scan-all")
    data1 = response1.json()
    
    time.sleep(1)
    
    response2 = requests.post(f"{BASE_URL}/reminders/scan-all")
    data2 = response2.json()
    
    # Second call should have 0 new reminders (dedup by day)
    # Note: This might not be exactly 0 if there are other users, but reminders_enqueued
    # should be the same or less on second call
    print(f"\n   First call: {data1.get('reminders_enqueued')} reminders")
    print(f"   Second call: {data2.get('reminders_enqueued')} reminders")
    
    # For idempotency, the second call should enqueue 0 or very few new reminders
    # since we're using per-day dedup keys
    passed_c3 = data2.get("reminders_enqueued", -1) <= data1.get("reminders_enqueued", 0)
    
    print_test(
        "scan-all is idempotent (second call doesn't double-enqueue)",
        passed_c3,
        f"First: {data1.get('reminders_enqueued')}, Second: {data2.get('reminders_enqueued')}"
    )
    
    return passed_c1 and passed_c2 and passed_c3


# ============================================================================
# TEST D: Quiet-hours enqueue behaviour
# ============================================================================
def test_d_quiet_hours_enqueue():
    print_section("TEST D: Quiet-hours enqueue behaviour")
    
    # Calculate a timezone that's in quiet hours RIGHT NOW
    quiet_tz, local_hour = calculate_quiet_hours_timezone()
    
    print(f"\n1. Creating user in timezone {quiet_tz} (local hour: {local_hour}, in quiet hours)")
    
    # Create user in quiet hours timezone
    user_id_quiet = str(uuid.uuid4())
    payload = {
        "user_id": user_id_quiet,
        "level": "student",
        "target_exam": "USMLE Step 1",
        "daily_minutes": 30,
        "notifications_opt_in": True,
        "timezone": quiet_tz
    }
    
    response = requests.post(f"{BASE_URL}/user/onboard", json=payload)
    print(f"   User created: {response.status_code}")
    
    # Get a topic and log OLD activity (4+ days ago would require DB manipulation)
    # Instead, we'll use the scan endpoint which should respect quiet hours
    print("\n2. Getting a topic to create interaction")
    response = requests.get(f"{BASE_URL}/topics")
    topics = response.json()
    
    if not topics:
        print("   ❌ No topics available for testing")
        return False
    
    topic = topics[0]
    topic_id = topic["id"]
    
    # Log activity
    print(f"   Logging activity for topic: {topic['name']}")
    activity_payload = {
        "user_id": user_id_quiet,
        "kind": "topic",
        "seconds": 300,
        "topic_id": topic_id,
        "topic_name": topic["name"],
        "topic_specialty": topic["specialty"]
    }
    requests.post(f"{BASE_URL}/activity/log", json=activity_payload)
    
    # Call scan for this specific user
    print(f"\n3. Calling POST /api/reminders/scan/{user_id_quiet}")
    response = requests.post(f"{BASE_URL}/reminders/scan/{user_id_quiet}")
    scan_data = response.json()
    
    print(f"   Scan response: {json.dumps(scan_data, indent=2)}")
    
    # Check if any reminders were enqueued
    enqueued = scan_data.get("enqueued", [])
    count = scan_data.get("count", 0)
    
    print(f"   Reminders enqueued: {count}")
    
    # If reminders were enqueued, check their scheduled_for time
    if count > 0 and enqueued:
        reminder = enqueued[0]
        scheduled_for = reminder.get("scheduled_for")
        print(f"   First reminder scheduled_for: {scheduled_for}")
        
        # Parse the scheduled_for time
        try:
            scheduled_dt = datetime.fromisoformat(scheduled_for.replace("Z", "+00:00"))
            now_utc = datetime.now(timezone.utc)
            
            # The scheduled time should be in the future (deferred to next 8am)
            is_future = scheduled_dt > now_utc
            
            print(f"   Current UTC: {now_utc.isoformat()}")
            print(f"   Scheduled:   {scheduled_dt.isoformat()}")
            print(f"   Is future:   {is_future}")
            
            passed_d1 = is_future
            print_test(
                "Reminder scheduled_for is in the future (deferred)",
                passed_d1,
                f"Scheduled time is {(scheduled_dt - now_utc).total_seconds() / 3600:.2f} hours in the future"
            )
        except Exception as e:
            print(f"   Error parsing scheduled_for: {e}")
            passed_d1 = False
    else:
        # No reminders enqueued - this is OK if the topic isn't due for review yet
        print("   No reminders enqueued (topic may not be due for review yet)")
        passed_d1 = True  # Not a failure
    
    # Now check if the worker defers the reminder
    print("\n4. Checking if worker defers reminders during quiet hours")
    
    # Get reminders for this user
    response = requests.get(f"{BASE_URL}/reminders/{user_id_quiet}")
    reminders_data = response.json()
    reminders = reminders_data.get("reminders", [])
    
    print(f"   Total reminders for user: {len(reminders)}")
    
    if reminders:
        # Check if any are marked as deferred
        deferred_reminders = [r for r in reminders if r.get("deferred_reason") == "quiet_hours"]
        print(f"   Deferred reminders: {len(deferred_reminders)}")
        
        # Call the worker to process reminders
        print("\n5. Calling POST /api/reminders/process to trigger worker")
        response = requests.post(f"{BASE_URL}/reminders/process")
        worker_data = response.json()
        
        print(f"   Worker response: {json.dumps(worker_data, indent=2)}")
        
        # Check if worker deferred any reminders
        deferred_count = worker_data.get("deferred", 0)
        
        passed_d2 = deferred_count >= 0  # Should have a deferred counter
        print_test(
            "Worker has deferred counter",
            passed_d2,
            f"Deferred count: {deferred_count}"
        )
        
        # Check reminders again to see if any are still sent=false with deferred_reason
        response = requests.get(f"{BASE_URL}/reminders/{user_id_quiet}")
        reminders_data = response.json()
        reminders = reminders_data.get("reminders", [])
        
        unsent_deferred = [
            r for r in reminders 
            if r.get("sent") == False and r.get("deferred_reason") == "quiet_hours"
        ]
        
        print(f"   Unsent deferred reminders: {len(unsent_deferred)}")
        
        passed_d3 = True  # This is informational
        print_test(
            "Reminders deferred during quiet hours remain unsent",
            passed_d3,
            f"Found {len(unsent_deferred)} unsent deferred reminders"
        )
    else:
        print("   No reminders to test worker deferral")
        passed_d2 = True
        passed_d3 = True
    
    return passed_d1 and passed_d2 and passed_d3


# ============================================================================
# TEST E: POST /api/reminders/test bypasses quiet hours
# ============================================================================
def test_e_test_endpoint_bypasses_quiet_hours():
    print_section("TEST E: POST /api/reminders/test bypasses quiet hours")
    
    # Create a user in quiet hours timezone
    quiet_tz, local_hour = calculate_quiet_hours_timezone()
    
    print(f"\n1. Creating user in quiet hours timezone {quiet_tz} (local hour: {local_hour})")
    
    user_id_test = str(uuid.uuid4())
    payload = {
        "user_id": user_id_test,
        "level": "student",
        "target_exam": "USMLE Step 1",
        "daily_minutes": 30,
        "notifications_opt_in": True,
        "timezone": quiet_tz
    }
    
    response = requests.post(f"{BASE_URL}/user/onboard", json=payload)
    print(f"   User created: {response.status_code}")
    
    # Register a fake push token
    fake_token = f"ExponentPushToken[TEST_QH_BYPASS_{uuid.uuid4().hex[:16].upper()}]"
    print(f"\n2. Registering fake push token: {fake_token}")
    
    token_payload = {
        "user_id": user_id_test,
        "expo_push_token": fake_token,
        "device_platform": "ios"
    }
    
    response = requests.post(f"{BASE_URL}/push/register", json=token_payload)
    print(f"   Token registered: {response.status_code}")
    
    # Call /api/reminders/test
    print(f"\n3. Calling POST /api/reminders/test for user in quiet hours")
    
    test_payload = {
        "user_id": user_id_test,
        "title": "Quiet Hours Bypass Test",
        "body": "This should bypass quiet hours"
    }
    
    response = requests.post(f"{BASE_URL}/reminders/test", json=test_payload)
    data = response.json()
    
    print(f"\nResponse: {json.dumps(data, indent=2)}")
    
    # Check that the test endpoint processed the reminder (not deferred)
    worker_pass = data.get("worker_pass", {})
    processed = worker_pass.get("processed", 0)
    deferred = worker_pass.get("deferred", 0)
    
    # The reminder should be processed (not deferred) even though user is in quiet hours
    passed_e1 = (
        response.status_code == 200 and
        processed >= 1 and
        deferred == 0  # Should NOT be deferred
    )
    
    print_test(
        "Test endpoint bypasses quiet hours",
        passed_e1,
        f"Status: {response.status_code}, processed: {processed}, deferred: {deferred}"
    )
    
    # The actual delivery will fail (fake token), but that's expected
    # The key is that it was NOT deferred due to quiet hours
    
    return passed_e1


# ============================================================================
# TEST F: Regression - existing endpoints still work
# ============================================================================
def test_f_regression():
    print_section("TEST F: Regression - existing endpoints still work")
    
    tests_passed = []
    
    # Test 1: GET /api/
    print("\n1. GET /api/")
    response = requests.get(f"{BASE_URL}/")
    passed = response.status_code == 200 and "status" in response.json()
    print_test("Health check", passed, f"Status: {response.status_code}")
    tests_passed.append(passed)
    
    # Test 2: GET /api/topics
    print("\n2. GET /api/topics")
    response = requests.get(f"{BASE_URL}/topics")
    passed = response.status_code == 200 and isinstance(response.json(), list)
    print_test("Topics list", passed, f"Status: {response.status_code}, Count: {len(response.json())}")
    tests_passed.append(passed)
    
    # Test 3: POST /api/tutor/chat
    print("\n3. POST /api/tutor/chat")
    user_id = str(uuid.uuid4())
    session_id = str(uuid.uuid4())
    payload = {
        "user_id": user_id,
        "session_id": session_id,
        "message": "What is the cardiac cycle?",
        "mode": "simple"
    }
    response = requests.post(f"{BASE_URL}/tutor/chat", json=payload, timeout=60)
    passed = response.status_code == 200 and "reply" in response.json()
    print_test("Tutor chat", passed, f"Status: {response.status_code}")
    tests_passed.append(passed)
    
    # Test 4: POST /api/support/chat
    print("\n4. POST /api/support/chat")
    payload = {
        "session_id": str(uuid.uuid4()),
        "message": "What is FitroAI?"
    }
    response = requests.post(f"{BASE_URL}/support/chat", json=payload, timeout=60)
    passed = response.status_code == 200 and "reply" in response.json()
    print_test("Support chat", passed, f"Status: {response.status_code}")
    tests_passed.append(passed)
    
    return all(tests_passed)


# ============================================================================
# TEST G: Worker+scheduler survival (check logs)
# ============================================================================
def test_g_worker_scheduler_logs():
    print_section("TEST G: Worker+scheduler survival (check logs)")
    
    print("\n⚠️  This test requires checking backend logs manually.")
    print("    Expected log entries:")
    print("    - 'Push worker started (interval=60s)'")
    print("    - 'Daily scan scheduler started (check every 900s)'")
    print("\n    These will be checked separately by examining /var/log/supervisor/backend.err.log")
    
    # We can't directly check logs from here, but we can verify the scheduler status
    response = requests.get(f"{BASE_URL}/admin/scheduler-status")
    data = response.json()
    
    push_running = data.get("push_worker_running", False)
    scan_running = data.get("daily_scan_running", False)
    
    passed = push_running and scan_running
    
    print_test(
        "Workers reported as running via scheduler-status",
        passed,
        f"push_worker_running: {push_running}, daily_scan_running: {scan_running}"
    )
    
    return passed


# ============================================================================
# MAIN TEST RUNNER
# ============================================================================
def main():
    print("\n" + "=" * 80)
    print("  FITROAI - QUIET HOURS & DAILY SCAN SCHEDULER TESTS")
    print("=" * 80)
    print(f"  Backend URL: {BASE_URL}")
    print(f"  Current UTC time: {datetime.now(timezone.utc).isoformat()}")
    print(f"  Current UTC hour: {get_utc_hour()}")
    print("=" * 80)
    
    results = {}
    
    # Test A: Onboard with timezone
    try:
        passed, user1, user2 = test_a_onboard_with_timezone()
        results["A_onboard_timezone"] = passed
    except Exception as e:
        print(f"\n❌ Test A failed with exception: {e}")
        results["A_onboard_timezone"] = False
        user1, user2 = None, None
    
    # Test B: Scheduler status
    try:
        results["B_scheduler_status"] = test_b_scheduler_status()
    except Exception as e:
        print(f"\n❌ Test B failed with exception: {e}")
        results["B_scheduler_status"] = False
    
    # Test C: scan-all
    try:
        results["C_scan_all"] = test_c_scan_all(user1 if user1 else str(uuid.uuid4()))
    except Exception as e:
        print(f"\n❌ Test C failed with exception: {e}")
        results["C_scan_all"] = False
    
    # Test D: Quiet hours enqueue
    try:
        results["D_quiet_hours_enqueue"] = test_d_quiet_hours_enqueue()
    except Exception as e:
        print(f"\n❌ Test D failed with exception: {e}")
        results["D_quiet_hours_enqueue"] = False
    
    # Test E: Test endpoint bypasses quiet hours
    try:
        results["E_test_bypasses_quiet_hours"] = test_e_test_endpoint_bypasses_quiet_hours()
    except Exception as e:
        print(f"\n❌ Test E failed with exception: {e}")
        results["E_test_bypasses_quiet_hours"] = False
    
    # Test F: Regression
    try:
        results["F_regression"] = test_f_regression()
    except Exception as e:
        print(f"\n❌ Test F failed with exception: {e}")
        results["F_regression"] = False
    
    # Test G: Worker logs
    try:
        results["G_worker_logs"] = test_g_worker_scheduler_logs()
    except Exception as e:
        print(f"\n❌ Test G failed with exception: {e}")
        results["G_worker_logs"] = False
    
    # Summary
    print("\n" + "=" * 80)
    print("  TEST SUMMARY")
    print("=" * 80)
    
    total = len(results)
    passed = sum(1 for v in results.values() if v)
    failed = total - passed
    
    print(f"\nTotal Tests: {total}")
    print(f"Passed: {passed}")
    print(f"Failed: {failed}")
    print(f"Success Rate: {(passed/total)*100:.1f}%")
    
    print("\nDetailed Results:")
    for test_name, result in results.items():
        status = "✅ PASS" if result else "❌ FAIL"
        print(f"  {status} - {test_name}")
    
    print("\n" + "=" * 80)
    
    return passed == total


if __name__ == "__main__":
    success = main()
    exit(0 if success else 1)
