from tests.conftest import add_tx, category_id


def test_overall_and_category_budget_status(client, alice):
    h = alice["headers"]
    food = category_id(client, h, "Food & Dining")
    overall = client.post("/api/budgets", headers=h, json={"year": 2026, "month": 3, "amount": "1000"})
    assert overall.status_code == 201
    assert overall.json()["category_id"] is None
    assert overall.json()["status"] == "ok" and overall.json()["spent"] == 0

    r = client.post("/api/budgets", headers=h, json={"category_id": food, "year": 2026, "month": 3, "amount": 500})
    assert r.status_code == 201

    add_tx(client, h, category="Food & Dining", amount="400", date="2026-03-04")  # 80% of food
    add_tx(client, h, category="Transport", amount="300", date="2026-03-05")
    add_tx(client, h, category="Food & Dining", amount="999", date="2026-04-01")  # other month
    add_tx(client, h, type="income", category="Salary", amount="5000", date="2026-03-01")  # income ignored

    budgets = {b["category_id"]: b for b in client.get("/api/budgets", headers=h, params={"month": "2026-03"}).json()}
    assert budgets[None]["spent"] == 700.0
    assert budgets[None]["remaining"] == 300.0
    assert budgets[None]["percent_used"] == 70.0
    assert budgets[None]["status"] == "ok"
    assert budgets[food]["spent"] == 400.0
    assert budgets[food]["status"] == "warning"

    add_tx(client, h, category="Food & Dining", amount="150", date="2026-03-20")
    budgets = {b["category_id"]: b for b in client.get("/api/budgets", headers=h, params={"month": "2026-03"}).json()}
    assert budgets[food]["status"] == "exceeded"
    assert budgets[food]["remaining"] == -50.0
    assert budgets[None]["status"] == "warning"  # 850 / 1000

    dash = client.get("/api/dashboard", headers=h, params={"month": "2026-03"}).json()
    assert dash["overall_budget"]["percent_used"] == 85.0
    assert {a["status"] for a in dash["budget_alerts"]} == {"warning", "exceeded"}


def test_budget_rules(client, alice):
    h = alice["headers"]
    food = category_id(client, h, "Food & Dining")
    salary = category_id(client, h, "Salary")
    body = {"category_id": food, "year": 2026, "month": 5, "amount": 100}
    assert client.post("/api/budgets", headers=h, json=body).status_code == 201
    assert client.post("/api/budgets", headers=h, json=body).status_code == 409
    assert client.post("/api/budgets", headers=h, json={"year": 2026, "month": 5, "amount": 100}).status_code == 201
    assert client.post("/api/budgets", headers=h, json={"year": 2026, "month": 5, "amount": 200}).status_code == 409
    assert client.post("/api/budgets", headers=h, json={**body, "category_id": salary}).status_code == 400
    assert client.post("/api/budgets", headers=h, json={**body, "month": 13}).status_code == 422
    assert client.post("/api/budgets", headers=h, json={**body, "month": 6, "amount": 0}).status_code == 422
    assert client.get("/api/budgets", headers=h, params={"month": "2026-5"}).status_code == 400


def test_update_delete_and_copy(client, alice):
    h = alice["headers"]
    food = category_id(client, h, "Food & Dining")
    b = client.post("/api/budgets", headers=h, json={"category_id": food, "year": 2026, "month": 1, "amount": 100}).json()
    client.post("/api/budgets", headers=h, json={"year": 2026, "month": 1, "amount": 900})
    upd = client.patch(f"/api/budgets/{b['id']}", headers=h, json={"amount": 250})
    assert upd.status_code == 200 and upd.json()["amount"] == 250.0

    copied = client.post("/api/budgets/copy", headers=h, params={"from": "2026-01", "to": "2026-02"})
    assert copied.status_code == 200
    assert sorted(x["amount"] for x in copied.json()) == [250.0, 900.0]
    # copying again does not duplicate
    again = client.post("/api/budgets/copy", headers=h, params={"from": "2026-01", "to": "2026-02"})
    assert len(again.json()) == 2

    assert client.delete(f"/api/budgets/{b['id']}", headers=h).status_code == 204
    assert len(client.get("/api/budgets", headers=h, params={"month": "2026-01"}).json()) == 1


def test_deleting_category_removes_its_budgets(client, alice):
    h = alice["headers"]
    cat = client.post("/api/categories", headers=h, json={"name": "Hobby", "type": "expense"}).json()
    client.post("/api/budgets", headers=h, json={"category_id": cat["id"], "year": 2026, "month": 1, "amount": 100})
    assert client.delete(f"/api/categories/{cat['id']}", headers=h).status_code == 204
    assert client.get("/api/budgets", headers=h, params={"month": "2026-01"}).json() == []
