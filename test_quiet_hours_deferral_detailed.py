"""
Additional detailed test for quiet hours deferral behavior.
This test creates a reminder and verifies it gets deferred during quiet hours.
"""
import requests
import json
import uuid
from datetime import datetime, timezone, timedelta
import time

BASE_URL = "https://fitro-ai-clone.preview.emergentagent.com/api"

def print_test(name, passed, details=""):
    status = "✅ PASS" if passed else "❌ FAIL"
    print(f"\n{status} - {name}")
    if details:
        print(f"   {details}")

def get_utc_hour():
    return datetime.now(timezone.utc).hour

def calculate_quiet_hours_timezone():
    """Calculate a timezone that's in quiet hours RIGHT NOW"""
    utc_hour = get_utc_hour()
    for offset in range(-12, 13):
        local_hour = (utc_hour + offset) % 24
        if local_hour >= 22 or local_hour < 8:
            if offset >= 0:
                tz = f"Etc/GMT-{offset}"
            else:
                tz = f"Etc/GMT+{-offset}"
            return tz, local_hour
    return "UTC", utc_hour

print("=" * 80)
print("DETAILED QUIET HOURS DEFERRAL TEST")
print("=" * 80)

# Step 1: Create user in quiet hours timezone
quiet_tz, local_hour = calculate_quiet_hours_timezone()
print(f"\n1. Creating user in timezone {quiet_tz} (local hour: {local_hour}, in quiet hours)")

user_id = str(uuid.uuid4())
payload = {
    "user_id": user_id,
    "level": "student",
    "target_exam": "USMLE Step 1",
    "daily_minutes": 30,
    "notifications_opt_in": True,
    "timezone": quiet_tz
}

response = requests.post(f"{BASE_URL}/user/onboard", json=payload)
print(f"   User created: {response.status_code}")

# Step 2: Register a push token
fake_token = f"ExponentPushToken[QUIET_HOURS_TEST_{uuid.uuid4().hex[:12].upper()}]"
print(f"\n2. Registering push token: {fake_token}")

token_payload = {
    "user_id": user_id,
    "expo_push_token": fake_token,
    "device_platform": "ios"
}

response = requests.post(f"{BASE_URL}/push/register", json=token_payload)
print(f"   Token registered: {response.status_code}")

# Step 3: Get a topic to create an old interaction
print("\n3. Creating an old topic interaction")
response = requests.get(f"{BASE_URL}/topics")
topics = response.json()

if topics:
    topic = topics[0]
    topic_id = topic["id"]
    
    # Log activity for this topic
    activity_payload = {
        "user_id": user_id,
        "kind": "topic",
        "seconds": 300,
        "topic_id": topic_id,
        "topic_name": topic["name"],
        "topic_specialty": topic["specialty"]
    }
    response = requests.post(f"{BASE_URL}/activity/log", json=activity_payload)
    print(f"   Activity logged for topic: {topic['name']}")

# Step 4: Manually create a reminder that's due NOW (scheduled_for = now)
print("\n4. Manually creating a reminder via MongoDB (simulating a due reminder)")
print("   Note: We'll use the scan endpoint instead to create a reminder")

# Use scan to create reminders
response = requests.post(f"{BASE_URL}/reminders/scan/{user_id}")
scan_data = response.json()
print(f"   Scan result: {scan_data.get('count', 0)} reminders enqueued")

if scan_data.get('count', 0) > 0:
    enqueued = scan_data.get('enqueued', [])
    if enqueued:
        reminder = enqueued[0]
        scheduled_for = reminder.get('scheduled_for')
        print(f"   Reminder scheduled_for: {scheduled_for}")
        
        # Parse and check if it's in the future (deferred)
        try:
            scheduled_dt = datetime.fromisoformat(scheduled_for.replace("Z", "+00:00"))
            now_utc = datetime.now(timezone.utc)
            hours_ahead = (scheduled_dt - now_utc).total_seconds() / 3600
            
            print(f"   Current UTC: {now_utc.isoformat()}")
            print(f"   Scheduled:   {scheduled_dt.isoformat()}")
            print(f"   Hours ahead: {hours_ahead:.2f}")
            
            # Should be deferred to next 8am local (which is in the future)
            is_deferred = hours_ahead > 0
            print_test(
                "Reminder was deferred to future time (next 8am local)",
                is_deferred,
                f"Scheduled {hours_ahead:.2f} hours in the future"
            )
        except Exception as e:
            print(f"   Error: {e}")

# Step 5: Try to process reminders and verify deferral
print("\n5. Calling worker to process reminders")
response = requests.post(f"{BASE_URL}/reminders/process")
worker_data = response.json()

print(f"   Worker result: processed={worker_data.get('processed', 0)}, "
      f"deferred={worker_data.get('deferred', 0)}, "
      f"sent={worker_data.get('sent', 0)}")

# Step 6: Check reminders to see if any have deferred_reason
print("\n6. Checking reminders for deferred_reason")
response = requests.get(f"{BASE_URL}/reminders/{user_id}")
reminders_data = response.json()
reminders = reminders_data.get("reminders", [])

print(f"   Total reminders: {len(reminders)}")

for i, r in enumerate(reminders):
    print(f"\n   Reminder {i+1}:")
    print(f"     ID: {r.get('id')}")
    print(f"     sent: {r.get('sent')}")
    print(f"     scheduled_for: {r.get('scheduled_for')}")
    print(f"     deferred_reason: {r.get('deferred_reason', 'None')}")
    print(f"     delivery_attempts: {r.get('delivery_attempts', 0)}")

# Check if any reminders have deferred_reason = quiet_hours
deferred_reminders = [r for r in reminders if r.get('deferred_reason') == 'quiet_hours']
print(f"\n   Reminders with deferred_reason='quiet_hours': {len(deferred_reminders)}")

print("\n" + "=" * 80)
print("TEST COMPLETE")
print("=" * 80)
