# Architecture (Stages 1–2)

Django 5 + Django REST Framework, JWT auth (Simple JWT), drf-spectacular for OpenAPI. PostgreSQL (Stage 2) — see `database-schema.md`.

| App | Responsibility |
|---|---|
| core | `TimeStampedModel`, domain exceptions, single JSON error format |
| accounts | Email-login `User` (STUDENT / CANTEEN_ADMIN / SUPER_ADMIN), `StudentProfile`, JWT, permission classes, super-admin user management, `AdminActivityLog` |
| food | `Category`, `FoodItem` (soft delete, search/filter) |
| inventory | `Inventory` (1:1 per food item), append-only `StockMovement` ledger |
| pickups | `PickupSlot` (capacity, DB check constraints), QR verification endpoint |
| orders | `Order`, `OrderItem`; all order business logic in `services.py` |
| payments | `Payment`, Razorpay wrapper (`gateway.py`), HMAC signature verification |
| notifications | In-app notifications created by order/payment events; canteen-wide `Announcement`s |
| analytics | Dashboard, sales (daily/weekly/monthly), top items, platform stats |

## Key rules
- Views are thin; state changes live in `services.py` inside `transaction.atomic()`.
- Row locks (`select_for_update`) are always taken in the same order: order -> pickup slot -> inventory rows sorted by id. They are no-ops on SQLite and become real row locks on PostgreSQL (to be verified in Stage 2).
- Prices and totals are computed on the server; item names and unit prices are snapshotted on `OrderItem`.
- Payment status is never accepted from clients: only a valid HMAC-SHA256 signature moves an order to CONFIRMED.
- QR token = `secrets.token_urlsafe(32)`, checked under a row lock so it works exactly once.
- Students see/cancel only their own orders (others get 404).
- DB constraints back up the code: positive prices, `booked_count <= capacity`, one SUCCESS payment per order, unique food per order.

## Error format
`{"error": {"code": "...", "message": "...", "details": {...}}}` — 400 validation/rule, 401, 403, 404, 409 conflict (slot full, stock gone, QR already used).

## Frontend
React + TypeScript SPA in `frontend/` (see `frontend.md`). It talks to this API only through `frontend/src/services/*`.

## Not built yet
Channels/Redis real-time push (the frontend polls instead), Razorpay webhook and the actual refund API call (cancelled paid orders are flagged `REFUND_PENDING`), pickup-reminder notifications, cloud storage for uploaded food images (local `media/` is used).
