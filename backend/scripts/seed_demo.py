"""DEMO ONLY: create a demo account with sample transactions for local screenshots/testing.

    python -m scripts.seed_demo            # creates demo@spendwise.dev / Demo1234
    python -m scripts.seed_demo --reset    # deletes and recreates the demo account

Never run this against a production database. The data it creates is randomly generated
sample data, not real financial information.
"""
import argparse
import datetime as dt
import random
from decimal import Decimal

from sqlalchemy import select

from app.db.session import SessionLocal
from app.models import Budget, Category, Transaction, User
from app.schemas.user import UserCreate
from app.services.auth_service import register_user
from app.services.periods import shift_month

DEMO_EMAIL = "demo@spendwise.dev"
DEMO_PASSWORD = "Demo1234"

EXPENSES = [
    ("Rent", 9000, 9000, 1),
    ("Food & Dining", 120, 650, 10),
    ("Groceries", 300, 1400, 4),
    ("Transport", 40, 350, 8),
    ("Bills & Utilities", 400, 1200, 2),
    ("Shopping", 500, 3500, 2),
    ("Entertainment", 199, 900, 3),
    ("Education", 300, 2500, 1),
    ("Health", 150, 800, 1),
]


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--reset", action="store_true")
    args = parser.parse_args()
    rng = random.Random(42)

    with SessionLocal() as db:
        existing = db.scalar(select(User).where(User.email == DEMO_EMAIL))
        if existing and not args.reset:
            print(f"Demo user already exists ({DEMO_EMAIL}). Use --reset to recreate.")
            return
        if existing:
            db.delete(existing)
            db.commit()

        user = register_user(db, UserCreate(name="Demo User", email=DEMO_EMAIL, password=DEMO_PASSWORD))
        cats = {c.name: c for c in db.scalars(select(Category).where(Category.user_id == user.id))}
        today = dt.date.today()

        for back in range(5, -1, -1):
            y, m = shift_month(today.year, today.month, -back)
            last_day = today.day if back == 0 else 28

            def day(lo: int = 1) -> dt.date:
                return dt.date(y, m, rng.randint(lo, max(lo, last_day)))

            db.add(Transaction(user_id=user.id, category_id=cats["Salary"].id, type="income",
                               amount=Decimal("45000"), description="Monthly salary", date=dt.date(y, m, 1)))
            if rng.random() < 0.6:
                db.add(Transaction(user_id=user.id, category_id=cats["Freelance"].id, type="income",
                                   amount=Decimal(rng.randrange(3000, 12000, 500)),
                                   description="Freelance project", date=day()))
            for name, lo, hi, count in EXPENSES:
                for _ in range(count):
                    if back == 0 and rng.random() < 0.4:
                        continue
                    amt = Decimal(lo if lo == hi else rng.randrange(lo, hi)).quantize(Decimal("0.01"))
                    db.add(Transaction(user_id=user.id, category_id=cats[name].id, type="expense",
                                       amount=amt, description=f"{name} (sample)", date=day()))

        db.add(Budget(user_id=user.id, category_id=None, year=today.year, month=today.month, amount=Decimal("30000")))
        db.add(Budget(user_id=user.id, category_id=cats["Food & Dining"].id, year=today.year,
                      month=today.month, amount=Decimal("3000")))
        db.add(Budget(user_id=user.id, category_id=cats["Shopping"].id, year=today.year,
                      month=today.month, amount=Decimal("2500")))
        db.commit()
        print(f"Demo account ready: {DEMO_EMAIL} / {DEMO_PASSWORD} (sample data only)")


if __name__ == "__main__":
    main()
