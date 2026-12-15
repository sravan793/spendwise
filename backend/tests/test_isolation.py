"""Every user-owned resource must be invisible to other users (404, never 403)."""
from tests.conftest import add_tx, category_id


def test_users_cannot_touch_each_others_data(client, alice, make_user):
    ha = alice["headers"]
    tx = add_tx(client, ha, amount="999", description="Alice secret")
    cat = client.post("/api/categories", headers=ha, json={"name": "Alice Only", "type": "expense"}).json()
    budget = client.post("/api/budgets", headers=ha, json={"year": 2026, "month": 3, "amount": 5000}).json()

    bob, hb = make_user("bob@example.com", "Bob")

    # Transactions
    assert bob.get(f"/api/transactions/{tx['id']}", headers=hb).status_code == 404
    assert bob.patch(f"/api/transactions/{tx['id']}", headers=hb, json={"amount": 1}).status_code == 404
    assert bob.delete(f"/api/transactions/{tx['id']}", headers=hb).status_code == 404
    assert bob.get("/api/transactions", headers=hb).json()["total"] == 0
    assert bob.get("/api/transactions", headers=hb, params={"search": "secret"}).json()["total"] == 0

    # Categories
    assert bob.get(f"/api/categories/{cat['id']}", headers=hb).status_code == 404
    assert bob.patch(f"/api/categories/{cat['id']}", headers=hb, json={"name": "Mine"}).status_code == 404
    assert bob.delete(f"/api/categories/{cat['id']}", headers=hb).status_code == 404
    assert "Alice Only" not in [c["name"] for c in bob.get("/api/categories", headers=hb).json()]
    # Bob can use the same name for his own category
    assert bob.post("/api/categories", headers=hb, json={"name": "Alice Only", "type": "expense"}).status_code == 201

    # Cannot attach his transaction or budget to Alice's category
    r = bob.post("/api/transactions", headers=hb, json={"type": "expense", "category_id": cat["id"], "amount": 5, "date": "2026-03-01"})
    assert r.status_code == 400
    r = bob.post("/api/budgets", headers=hb, json={"category_id": cat["id"], "year": 2026, "month": 3, "amount": 10})
    assert r.status_code == 400
    bob_tx = add_tx(bob, hb, amount="5")
    r = bob.patch(f"/api/transactions/{bob_tx['id']}", headers=hb, json={"category_id": cat["id"]})
    assert r.status_code == 400
    # Cannot reassign into another user's category either
    bob_cat = bob.post("/api/categories", headers=hb, json={"name": "Temp", "type": "expense"}).json()
    add_tx(bob, hb, category="Temp", amount="5")
    r = bob.delete(f"/api/categories/{bob_cat['id']}", headers=hb, params={"reassign_to": cat["id"]})
    assert r.status_code == 404

    # Budgets
    assert bob.patch(f"/api/budgets/{budget['id']}", headers=hb, json={"amount": 1}).status_code == 404
    assert bob.delete(f"/api/budgets/{budget['id']}", headers=hb).status_code == 404
    assert bob.get("/api/budgets", headers=hb, params={"month": "2026-03"}).json() == []

    # Aggregates and exports
    dash = bob.get("/api/dashboard", headers=hb, params={"month": "2026-03"}).json()
    assert dash["expenses"] == 10.0  # only Bob's two 5.00 expenses
    assert all(t["description"] != "Alice secret" for t in dash["recent_transactions"])
    csv_text = bob.get("/api/export/transactions.csv", headers=hb).text
    assert "Alice secret" not in csv_text

    # Alice's data is untouched
    assert client.get(f"/api/transactions/{tx['id']}", headers=ha).json()["amount"] == 999.0
    assert category_id(client, ha, "Alice Only") == cat["id"]


def test_deleting_user_cascades(client, alice, db):
    from app.models import Budget, Category, Transaction, User

    add_tx(client, alice["headers"])
    client.post("/api/budgets", headers=alice["headers"], json={"year": 2026, "month": 3, "amount": 100})
    user = db.query(User).one()
    db.delete(user)
    db.commit()
    assert db.query(Transaction).count() == 0
    assert db.query(Category).count() == 0
    assert db.query(Budget).count() == 0
