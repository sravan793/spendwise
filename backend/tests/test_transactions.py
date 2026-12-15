from tests.conftest import add_tx, category_id


def test_crud(client, alice):
    h = alice["headers"]
    tx = add_tx(client, h, amount="250.50", description="Lunch", date="2026-03-05")
    assert tx["amount"] == 250.5
    assert tx["category"]["name"] == "Food & Dining"

    got = client.get(f"/api/transactions/{tx['id']}", headers=h)
    assert got.status_code == 200 and got.json()["description"] == "Lunch"

    upd = client.patch(f"/api/transactions/{tx['id']}", headers=h, json={"amount": 300, "description": "Dinner"})
    assert upd.status_code == 200
    assert upd.json()["amount"] == 300.0 and upd.json()["description"] == "Dinner"

    assert client.delete(f"/api/transactions/{tx['id']}", headers=h).status_code == 204
    assert client.get(f"/api/transactions/{tx['id']}", headers=h).status_code == 404


def test_amount_validation(client, alice):
    h = alice["headers"]
    cat = category_id(client, h, "Food & Dining")
    base = {"type": "expense", "category_id": cat, "date": "2026-03-01"}
    for amount in [0, -5, "abc", "1.234", "10000000000.00"]:
        r = client.post("/api/transactions", headers=h, json={**base, "amount": amount})
        assert r.status_code == 422, amount
    assert client.post("/api/transactions", headers=h, json={**base, "amount": "0.01"}).status_code == 201


def test_type_must_match_category(client, alice):
    h = alice["headers"]
    salary = category_id(client, h, "Salary")
    r = client.post(
        "/api/transactions", headers=h,
        json={"type": "expense", "category_id": salary, "amount": 10, "date": "2026-03-01"},
    )
    assert r.status_code == 400
    tx = add_tx(client, h)
    r = client.patch(f"/api/transactions/{tx['id']}", headers=h, json={"type": "income"})
    assert r.status_code == 400
    r = client.patch(f"/api/transactions/{tx['id']}", headers=h, json={"type": "income", "category_id": salary})
    assert r.status_code == 200 and r.json()["type"] == "income"


def test_unknown_category_rejected(client, alice):
    r = client.post(
        "/api/transactions", headers=alice["headers"],
        json={"type": "expense", "category_id": 999999, "amount": 10, "date": "2026-03-01"},
    )
    assert r.status_code == 400


def test_filters_search_and_sort(client, alice):
    h = alice["headers"]
    add_tx(client, h, category="Food & Dining", amount="120", date="2026-01-15", description="Pizza night")
    add_tx(client, h, category="Transport", amount="40", date="2026-02-03", description="Metro card")
    add_tx(client, h, category="Rent", amount="9000", date="2026-02-01", description="February rent")
    add_tx(client, h, type="income", category="Salary", amount="20000", date="2026-02-28", description="Stipend")

    def q(**params):
        r = client.get("/api/transactions", headers=h, params=params)
        assert r.status_code == 200, r.text
        return r.json()

    assert q()["total"] == 4
    assert q(type="income")["total"] == 1
    assert q(type="expense")["total"] == 3
    assert q(category_id=category_id(client, h, "Rent"))["items"][0]["description"] == "February rent"
    assert q(start_date="2026-02-01", end_date="2026-02-28")["total"] == 3
    assert q(search="PIZZA")["total"] == 1
    assert q(search="transport")["total"] == 1  # matches category name
    assert q(search="100%")["total"] == 0  # wildcard characters are escaped
    amounts = [t["amount"] for t in q(sort="amount_desc")["items"]]
    assert amounts == sorted(amounts, reverse=True)
    dates = [t["date"] for t in q(sort="date_asc")["items"]]
    assert dates == sorted(dates)
    r = client.get("/api/transactions", headers=h, params={"start_date": "2026-03-01", "end_date": "2026-01-01"})
    assert r.status_code == 400


def test_pagination(client, alice):
    h = alice["headers"]
    for day in range(1, 26):
        add_tx(client, h, amount=str(day), date=f"2026-03-{day:02d}")
    p1 = client.get("/api/transactions", headers=h, params={"page": 1, "page_size": 10}).json()
    p3 = client.get("/api/transactions", headers=h, params={"page": 3, "page_size": 10}).json()
    assert p1["total"] == 25 and p1["pages"] == 3 and len(p1["items"]) == 10
    assert p1["items"][0]["date"] == "2026-03-25"
    assert len(p3["items"]) == 5
    ids = {t["id"] for t in p1["items"]} & {t["id"] for t in p3["items"]}
    assert not ids
    assert client.get("/api/transactions", headers=h, params={"page_size": 500}).status_code == 422
    assert client.get("/api/transactions", headers=h, params={"page": 0}).status_code == 422


def test_categories_crud_and_rules(client, alice):
    h = alice["headers"]
    r = client.post("/api/categories", headers=h, json={"name": "Gym", "type": "expense", "color": "#123abc", "icon": "dumbbell"})
    assert r.status_code == 201
    gym = r.json()
    assert gym["is_default"] is False
    assert client.post("/api/categories", headers=h, json={"name": "gym", "type": "income"}).status_code == 409
    assert client.post("/api/categories", headers=h, json={"name": "X", "type": "expense", "color": "red"}).status_code == 422
    assert client.patch(f"/api/categories/{gym['id']}", headers=h, json={"name": "Salary"}).status_code == 409
    assert client.patch(f"/api/categories/{gym['id']}", headers=h, json={"name": "Fitness"}).json()["name"] == "Fitness"

    add_tx(client, h, category="Fitness", amount="500")
    # in use -> must reassign
    assert client.delete(f"/api/categories/{gym['id']}", headers=h).status_code == 409
    salary = category_id(client, h, "Salary")
    assert client.delete(f"/api/categories/{gym['id']}", headers=h, params={"reassign_to": salary}).status_code == 400
    health = category_id(client, h, "Health")
    assert client.delete(f"/api/categories/{gym['id']}", headers=h, params={"reassign_to": health}).status_code == 204
    txs = client.get("/api/transactions", headers=h).json()["items"]
    assert txs[0]["category"]["name"] == "Health"
    usage = {c["name"]: c["transaction_count"] for c in client.get("/api/categories", headers=h).json()}
    assert usage["Health"] == 1 and "Fitness" not in usage
