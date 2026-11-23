def test_health_is_public_and_ok(client):
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.get_json() == {"data": {"status": "ok"}}
