# SpendWise API

Base URL: `/api` (e.g. `http://localhost:8000/api`). Interactive OpenAPI docs are served by FastAPI at
`http://localhost:8000/docs` (Swagger UI) and `/redoc`.

## Conventions

- **Auth:** send `Authorization: Bearer <access_token>` on every endpoint except `register`, `login`,
  `refresh`, `logout` and `health`.
- **Refresh token:** an httpOnly cookie (`spendwise_refresh`, path `/api/auth`) set by `register`, `login`,
  `refresh` and `POST /users/me/password`. Browsers must send credentials (`withCredentials: true`).
- **Money:** request amounts are numbers or numeric strings, must be `> 0` with at most 2 decimals and 12 digits.
  Responses return plain JSON numbers.
- **Dates:** `YYYY-MM-DD`. Months: `YYYY-MM`.
- **Ownership:** every resource is scoped to the current user. Another user's record returns **404**, never 403.
- **Errors:** `{"detail": "message"}`. Validation errors (422) use FastAPI's list format.

| Status | Meaning |
| --- | --- |
| 400 | Business-rule violation (e.g. category type mismatch, inverted date range) |
| 401 | Missing, invalid, expired or revoked token |
| 404 | Not found **or** owned by another user |
| 409 | Conflict (duplicate email / category name / budget, category still in use) |
| 422 | Request validation failed |

## Auth

| Method | Path | Body | Notes |
| --- | --- | --- | --- |
| POST | `/auth/register` | `{name, email, password}` | 201. Seeds 15 default categories. Returns `{access_token, token_type, expires_in, user}` and sets refresh cookie. Password: 8–72 bytes, at least one letter and one number. |
| POST | `/auth/login` | `{email, password}` | Same response as register. 401 on bad credentials. |
| POST | `/auth/refresh` | – (cookie) | New access token and a rotated refresh cookie. |
| POST | `/auth/logout` | – (cookie) | 204. Revokes all of the user's tokens (all devices) and clears the cookie. |

## Users

| Method | Path | Body | Notes |
| --- | --- | --- | --- |
| GET | `/users/me` | – | Current user. |
| PATCH | `/users/me` | `{name?, email?, currency?, theme?}` | `currency`: `INR` (default), `USD`, `EUR`, `GBP`. `theme`: `dark`, `light`. 409 if email taken. |
| POST | `/users/me/password` | `{current_password, new_password}` | 400 if current password is wrong. Revokes other sessions; returns fresh tokens. |

## Categories

| Method | Path | Query / Body | Notes |
| --- | --- | --- | --- |
| GET | `/categories` | `?type=income\|expense` | Each item includes `transaction_count`. |
| POST | `/categories` | `{name, type, color?, icon?}` | 201. Names are unique per user (case-insensitive). `color` is `#rrggbb`. |
| GET | `/categories/{id}` | – | |
| PATCH | `/categories/{id}` | `{name?, color?, icon?}` | Type cannot be changed. |
| DELETE | `/categories/{id}` | `?reassign_to={id}` | 204. If the category has transactions, `reassign_to` (same type, owned by you) is required, otherwise 409. Budgets on the category are deleted. |

## Transactions

| Method | Path | Query / Body | Notes |
| --- | --- | --- | --- |
| GET | `/transactions` | `page` (≥1), `page_size` (1–100, default 20), `search`, `type`, `category_id`, `start_date`, `end_date`, `sort` | Returns `{items, total, page, page_size, pages}`. `search` matches description or category name (case-insensitive). `sort`: `date_desc` (default), `date_asc`, `amount_desc`, `amount_asc`. |
| POST | `/transactions` | `{type, category_id, amount, date, description?}` | 201. Category must belong to you and match `type`. |
| GET | `/transactions/{id}` | – | |
| PATCH | `/transactions/{id}` | any subset of the create fields | Type/category consistency is re-checked. |
| DELETE | `/transactions/{id}` | – | 204 |

## Budgets

| Method | Path | Query / Body | Notes |
| --- | --- | --- | --- |
| GET | `/budgets` | `?month=YYYY-MM` (default current) | Each budget includes `spent`, `remaining`, `percent_used`, `status` (`ok`, `warning` at ≥80%, `exceeded` above 100%). |
| POST | `/budgets` | `{category_id?, year, month, amount}` | 201. Omit/null `category_id` for the overall monthly budget. Only expense categories. One budget per user/category/month (409). |
| POST | `/budgets/copy` | `?from=YYYY-MM&to=YYYY-MM` | Copies budgets that don't already exist in the target month; returns the target month's budgets. |
| PATCH | `/budgets/{id}` | `{amount}` | |
| DELETE | `/budgets/{id}` | – | 204 |

## Reports

| Method | Path | Query | Notes |
| --- | --- | --- | --- |
| GET | `/dashboard` | `month=YYYY-MM` (default current) | `total_balance` (all-time), month `income`, `expenses`, `savings`, `savings_rate`, `overall_budget`, `budget_alerts`, `monthly` (12 months ending at `month`), `category_breakdown` (expenses), `weekly` (7 days ending today, or month end for past months, plus the prior 7 days), `recent_transactions` (6). |
| GET | `/analytics` | `start_date`, `end_date` (default: first day 5 months ago → today; max 5 years) | Totals, savings rate, average monthly expense, highest expense category, largest expense, per-month report, spending/income by category, savings trend (monthly and cumulative). |

## CSV export (streamed)

| Method | Path | Query | Notes |
| --- | --- | --- | --- |
| GET | `/export/transactions.csv` | same filters as `GET /transactions` (no paging) | No filters = all transactions. Columns: `id,date,type,category,description,amount`. |
| GET | `/export/monthly-report.csv` | `month=YYYY-MM` | Summary, per-category totals and that month's transactions. |

CSV files start with a UTF-8 BOM so Excel shows ₹/€/£ correctly, and cells beginning with `= + - @` are prefixed
with `'` to prevent spreadsheet formula injection.

## Health

`GET /health` → `{"status": "ok"}`
