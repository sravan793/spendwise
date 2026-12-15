import csv
import io

from tests.conftest import add_tx


def seed(client, h):
    # January
    add_tx(client, h, type="income", category="Salary", amount="30000", date="2026-01-01")
    add_tx(client, h, category="Rent", amount="10000", date="2026-01-02")
    add_tx(client, h, category="Food & Dining", amount="2500.75", date="2026-01-10")
    # February
    add_tx(client, h, type="income", category="Salary", amount="30000", date="2026-02-01")
    add_tx(client, h, type="income", category="Freelance", amount="5000", date="2026-02-14")
    add_tx(client, h, category="Rent", amount="10000", date="2026-02-02")
    add_tx(client, h, category="Food & Dining", amount="1200", date="2026-02-20", description="Groceries run")
    add_tx(client, h, category="Transport", amount="300", date="2026-02-25")
    add_tx(client, h, category="Food & Dining", amount="500", date="2026-02-27")
    add_tx(client, h, category="Transport", amount="200", date="2026-02-16")  # previous week


def test_dashboard_math(client, alice):
    h = alice["headers"]
    seed(client, h)
    d = client.get("/api/dashboard", headers=h, params={"month": "2026-02"}).json()
    assert d["month"] == "2026-02"
    assert d["income"] == 35000.0
    assert d["expenses"] == 12200.0
    assert d["savings"] == 22800.0
    assert d["savings_rate"] == 65.1
    # all-time balance = 65000 - 24700.75
    assert d["total_balance"] == 40299.25
    assert d["overall_budget"] is None

    breakdown = {s["name"]: s for s in d["category_breakdown"]}
    assert breakdown["Rent"]["amount"] == 10000.0
    assert breakdown["Food & Dining"]["amount"] == 1700.0
    assert breakdown["Food & Dining"]["count"] == 2
    assert breakdown["Transport"]["amount"] == 500.0
    assert round(sum(s["percent"] for s in d["category_breakdown"])) == 100
    assert d["category_breakdown"][0]["name"] == "Rent"  # sorted desc

    months = {p["month"]: p for p in d["monthly"]}
    assert len(d["monthly"]) == 12 and d["monthly"][-1]["month"] == "2026-02"
    assert months["2026-01"]["income"] == 30000.0 and months["2026-01"]["expense"] == 12500.75
    assert months["2026-01"]["savings"] == 17499.25
    assert months["2025-12"]["income"] == 0

    # Past month: the weekly window is the last 7 days of the month (Feb 22-28)
    w = d["weekly"]
    assert [p["date"] for p in w["days"]][0] == "2026-02-22" and w["days"][-1]["date"] == "2026-02-28"
    assert w["this_week_total"] == 800.0  # 300 + 500
    assert w["last_week_total"] == 1400.0  # Feb 15-21: 200 + 1200
    assert w["change_percent"] == -42.9

    assert len(d["recent_transactions"]) == 6
    assert d["recent_transactions"][0]["date"] == "2026-02-27"


def test_dashboard_empty_user(client, alice):
    d = client.get("/api/dashboard", headers=alice["headers"]).json()
    assert d["total_balance"] == 0 and d["income"] == 0 and d["savings_rate"] is None
    assert d["category_breakdown"] == [] and d["recent_transactions"] == []
    assert len(d["weekly"]["days"]) == 7 and d["weekly"]["change_percent"] is None


def test_dashboard_reflects_changes(client, alice):
    h = alice["headers"]
    tx = add_tx(client, h, amount="100", date="2026-02-10")
    assert client.get("/api/dashboard", headers=h, params={"month": "2026-02"}).json()["expenses"] == 100.0
    client.patch(f"/api/transactions/{tx['id']}", headers=h, json={"amount": 40})
    assert client.get("/api/dashboard", headers=h, params={"month": "2026-02"}).json()["expenses"] == 40.0
    client.delete(f"/api/transactions/{tx['id']}", headers=h)
    assert client.get("/api/dashboard", headers=h, params={"month": "2026-02"}).json()["expenses"] == 0.0


def test_analytics(client, alice):
    h = alice["headers"]
    seed(client, h)
    r = client.get("/api/analytics", headers=h, params={"start_date": "2026-01-01", "end_date": "2026-02-28"})
    assert r.status_code == 200
    a = r.json()
    assert a["total_income"] == 65000.0
    assert a["total_expense"] == 24700.75
    assert a["net_savings"] == 40299.25
    assert a["transaction_count"] == 10
    assert a["average_monthly_expense"] == 12350.38
    assert a["highest_expense_category"]["name"] == "Rent"
    assert a["highest_expense_category"]["amount"] == 20000.0
    assert a["largest_expense"]["amount"] == 10000.0
    assert [m["month"] for m in a["monthly"]] == ["2026-01", "2026-02"]
    assert [s["cumulative"] for s in a["savings_trend"]] == [17499.25, 40299.25]
    assert {s["name"] for s in a["income_by_category"]} == {"Salary", "Freelance"}

    feb = client.get("/api/analytics", headers=h, params={"start_date": "2026-02-15", "end_date": "2026-02-28"}).json()
    assert feb["total_expense"] == 2200.0 and feb["total_income"] == 0.0 and feb["savings_rate"] is None

    bad = client.get("/api/analytics", headers=h, params={"start_date": "2026-03-01", "end_date": "2026-01-01"})
    assert bad.status_code == 400
    assert client.get("/api/analytics", headers=h).status_code == 200  # default range


def _rows(text: str) -> list[list[str]]:
    return list(csv.reader(io.StringIO(text.lstrip("\ufeff"))))


def test_csv_export_all_and_filtered(client, alice):
    h = alice["headers"]
    seed(client, h)
    add_tx(client, h, amount="1", date="2026-02-03", description="=HYPERLINK(\"x\")")

    r = client.get("/api/export/transactions.csv", headers=h)
    assert r.status_code == 200
    assert r.headers["content-type"].startswith("text/csv")
    assert "attachment" in r.headers["content-disposition"]
    rows = _rows(r.text)
    assert rows[0] == ["id", "date", "type", "category", "description", "amount"]
    assert len(rows) == 12
    assert any(row[4] == "'=HYPERLINK(\"x\")" for row in rows[1:])  # formula injection neutralised

    r = client.get("/api/export/transactions.csv", headers=h, params={"type": "income", "start_date": "2026-02-01"})
    rows = _rows(r.text)
    assert "filtered" in r.headers["content-disposition"]
    assert len(rows) == 3 and {row[3] for row in rows[1:]} == {"Salary", "Freelance"}

    assert client.get("/api/export/transactions.csv").status_code == 401
    bad = client.get("/api/export/transactions.csv", headers=h, params={"start_date": "2026-03-01", "end_date": "2026-01-01"})
    assert bad.status_code == 400


def test_csv_monthly_report(client, alice):
    h = alice["headers"]
    seed(client, h)
    r = client.get("/api/export/monthly-report.csv", headers=h, params={"month": "2026-02"})
    assert r.status_code == 200
    assert 'spendwise-report-2026-02.csv' in r.headers["content-disposition"]
    rows = _rows(r.text)
    summary = {row[0]: row[1] for row in rows if len(row) >= 2}
    assert summary["Total income"] == "35000.00"
    assert summary["Total expenses"] == "12200.00"
    assert summary["Net savings"] == "22800.00"
    assert summary["Currency"] == "INR"
    tx_rows = [row for row in rows if len(row) == 6 and row[0].isdigit()]
    assert len(tx_rows) == 7 and all(row[1].startswith("2026-02") for row in tx_rows)
