"""X Monitor API tests - keywords, monitor, reports, settings, scheduler"""
import pytest
import requests
import os

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')


@pytest.fixture(scope="module")
def client():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


# Health
def test_root(client):
    r = client.get(f"{BASE_URL}/api/")
    assert r.status_code == 200
    assert "message" in r.json()


# Keywords CRUD
def test_get_keywords(client):
    r = client.get(f"{BASE_URL}/api/keywords")
    assert r.status_code == 200
    assert isinstance(r.json(), list)


def test_create_keyword(client):
    # delete TEST_OpenAI if exists
    keywords = client.get(f"{BASE_URL}/api/keywords").json()
    for kw in keywords:
        if kw['keyword'].lower() == 'test_openai':
            client.delete(f"{BASE_URL}/api/keywords/{kw['id']}")

    r = client.post(f"{BASE_URL}/api/keywords", json={"keyword": "TEST_OpenAI"})
    assert r.status_code == 200
    data = r.json()
    assert data["keyword"] == "TEST_OpenAI"
    assert "id" in data
    assert data["active"] == True
    return data["id"]


def test_create_duplicate_keyword(client):
    # ensure keyword exists
    client.post(f"{BASE_URL}/api/keywords", json={"keyword": "TEST_DupCheck"})
    r = client.post(f"{BASE_URL}/api/keywords", json={"keyword": "TEST_DupCheck"})
    assert r.status_code == 400
    # cleanup
    keywords = client.get(f"{BASE_URL}/api/keywords").json()
    for kw in keywords:
        if kw['keyword'].lower() == 'test_dupcheck':
            client.delete(f"{BASE_URL}/api/keywords/{kw['id']}")


def test_toggle_keyword_status(client):
    # Create a keyword to toggle
    r = client.post(f"{BASE_URL}/api/keywords", json={"keyword": "TEST_Toggle"})
    if r.status_code == 400:
        keywords = client.get(f"{BASE_URL}/api/keywords").json()
        kw = next((k for k in keywords if k['keyword'].lower() == 'test_toggle'), None)
    else:
        kw = r.json()

    kw_id = kw["id"]
    original_active = kw["active"]
    r2 = client.put(f"{BASE_URL}/api/keywords/{kw_id}", json={"active": not original_active})
    assert r2.status_code == 200
    assert r2.json()["active"] == (not original_active)
    # cleanup
    client.delete(f"{BASE_URL}/api/keywords/{kw_id}")


def test_delete_keyword(client):
    r = client.post(f"{BASE_URL}/api/keywords", json={"keyword": "TEST_Delete"})
    if r.status_code == 400:
        pytest.skip("Could not create keyword for deletion test (limit?)")
    kw_id = r.json()["id"]
    del_r = client.delete(f"{BASE_URL}/api/keywords/{kw_id}")
    assert del_r.status_code == 200
    # Verify gone
    keywords = client.get(f"{BASE_URL}/api/keywords").json()
    ids = [k["id"] for k in keywords]
    assert kw_id not in ids


def test_keyword_max_5_limit(client):
    """Ensure max 5 keywords limit is enforced"""
    # Clean up test keywords first
    keywords = client.get(f"{BASE_URL}/api/keywords").json()
    test_kws = [k for k in keywords if k['keyword'].startswith('TEST_')]
    for kw in test_kws:
        client.delete(f"{BASE_URL}/api/keywords/{kw['id']}")

    keywords = client.get(f"{BASE_URL}/api/keywords").json()
    current_count = len(keywords)
    created_ids = []

    for i in range(5 - current_count + 1):
        r = client.post(f"{BASE_URL}/api/keywords", json={"keyword": f"TEST_Max{i}"})
        if r.status_code == 200:
            created_ids.append(r.json()["id"])
        elif r.status_code == 400 and "Maximum" in r.json().get("detail", ""):
            # Good - limit enforced
            break

    # The last one should have failed
    # Check total count <= 5
    final_count = len(client.get(f"{BASE_URL}/api/keywords").json())
    assert final_count <= 5

    # cleanup
    for kid in created_ids:
        client.delete(f"{BASE_URL}/api/keywords/{kid}")


# Monitor
def test_manual_monitor_run(client):
    r = client.post(f"{BASE_URL}/api/monitor/run")
    assert r.status_code == 200
    data = r.json()
    assert data["status"] == "started"


def test_monitor_status(client):
    r = client.get(f"{BASE_URL}/api/monitor/status")
    assert r.status_code == 200
    data = r.json()
    assert "scheduler_running" in data


# Reports
def test_get_reports(client):
    r = client.get(f"{BASE_URL}/api/reports")
    assert r.status_code == 200
    assert isinstance(r.json(), list)


# Settings
def test_get_settings(client):
    r = client.get(f"{BASE_URL}/api/settings")
    assert r.status_code == 200
    data = r.json()
    assert "schedule_time" in data
    assert "email_enabled" in data
    assert "email_recipient" in data


def test_update_settings(client):
    r = client.put(f"{BASE_URL}/api/settings", json={"schedule_time": "09:00"})
    assert r.status_code == 200
    data = r.json()
    assert data["schedule_time"] == "09:00"
    # restore
    client.put(f"{BASE_URL}/api/settings", json={"schedule_time": "08:00"})


# Scheduler status
def test_scheduler_status(client):
    r = client.get(f"{BASE_URL}/api/scheduler/status")
    assert r.status_code == 200
    data = r.json()
    assert "running" in data
    assert data["running"] == True
