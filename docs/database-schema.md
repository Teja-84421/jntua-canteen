# Database schema (PostgreSQL)

Managed entirely through Django models and migrations (`apps/*/migrations`). Verified on PostgreSQL 16.

## ER diagram

```mermaid
erDiagram
    USER ||--o| STUDENT_PROFILE : "has (students)"
    USER ||--o{ ORDER : places
    USER ||--o{ NOTIFICATION : receives
    USER ||--o{ ADMIN_ACTIVITY_LOG : "performs (actor)"
    USER ||--o{ ANNOUNCEMENT : "creates"
    CATEGORY ||--o{ FOOD_ITEM : contains
    FOOD_ITEM ||--|| INVENTORY : "stock of"
    FOOD_ITEM ||--o{ STOCK_MOVEMENT : "history of"
    FOOD_ITEM ||--o{ ORDER_ITEM : "ordered as"
    PICKUP_SLOT ||--o{ ORDER : "books (capacity)"
    ORDER ||--|{ ORDER_ITEM : contains
    ORDER ||--o{ PAYMENT : "paid by"
    ORDER ||--o{ NOTIFICATION : "about"
    ORDER ||--o{ STOCK_MOVEMENT : "caused"

    USER { bigint id PK
        string email UK
        string role "STUDENT / CANTEEN_ADMIN / SUPER_ADMIN"
        string roll_number UK "nullable"
        string phone
        bool is_active }
    STUDENT_PROFILE { bigint user_id FK,UK
        string department
        smallint year_of_study "1-6" }
    CATEGORY { string name UK
        bool is_active }
    FOOD_ITEM { bigint category_id FK
        string name "unique per category"
        decimal price "gt 0"
        bool is_active }
    INVENTORY { bigint food_item_id FK,UK
        int quantity "gte 0"
        int low_stock_threshold }
    STOCK_MOVEMENT { bigint food_item_id FK
        int change "not 0"
        int quantity_after
        string reason
        bigint order_id FK }
    PICKUP_SLOT { date date
        time start_time "unique with date"
        time end_time "gt start"
        smallint capacity "gt 0"
        smallint booked_count "lte capacity" }
    ORDER { string order_number UK
        bigint user_id FK
        bigint pickup_slot_id FK
        string status
        decimal total_amount "gte 0"
        string qr_token UK
        datetime qr_used_at "only when COMPLETED" }
    ORDER_ITEM { bigint order_id FK
        bigint food_item_id FK
        string item_name "snapshot"
        decimal unit_price "snapshot"
        smallint quantity "gt 0"
        decimal line_total "= price x qty" }
    PAYMENT { bigint order_id FK
        string gateway_order_id UK
        string gateway_payment_id "unique when set"
        decimal amount "gt 0"
        string status }
    NOTIFICATION { bigint user_id FK
        string kind
        bool is_read }
    ANNOUNCEMENT { string title
        bool is_active
        datetime expires_at }
    ADMIN_ACTIVITY_LOG { bigint actor_id FK
        string action
        string target_type
        json details }
```

## Design notes
- **Normalised (3NF):** every fact lives in one table. The only intentional duplication is the *snapshot* of item name and unit price on `ORDER_ITEM`, so history never changes when the menu does.
- **Bookings:** a pickup booking *is* an `ORDER` pointing at a `PICKUP_SLOT`; `booked_count` is maintained under a row lock. A separate booking table would only duplicate that.
- **QR token:** `ORDER.qr_token` (`secrets.token_urlsafe(32)`, unique). One-time use is enforced by a row lock plus the `qr_used_at` column.
- **Admin information:** admins are `USER` rows with a `role`; all their actions are recorded in `ADMIN_ACTIVITY_LOG`. No separate admin-profile table was added because it would have no columns of its own.
- **Analytics** has no tables: dashboard and report numbers are computed with `GROUP BY` queries on `ORDER`, `ORDER_ITEM` and `PAYMENT` (indexed on `created_at` and `status`).
- Foreign keys to history (`ORDER`, `ORDER_ITEM`, `PAYMENT`, slots) use `ON DELETE PROTECT`, so referenced data cannot be removed by accident.

## Constraints enforced by PostgreSQL

| Table | Constraint | Rule |
|---|---|---|
| food_fooditem | `food_price_positive`, `food_prep_minutes_positive`, `uniq_food_name_per_category` | price > 0, prep time > 0, no duplicate names in a category |
| inventory_inventory | `quantity >= 0` | stock can never be negative |
| inventory_stockmovement | `stock_movement_nonzero` | a ledger entry must change something |
| pickups_pickupslot | `slot_not_overbooked`, `slot_end_after_start`, `slot_capacity_positive`, `uniq_slot_date_start` | booked ≤ capacity, valid times, no duplicate slot |
| orders_order | `order_total_non_negative`, `order_qr_used_only_when_completed`, unique `order_number`, unique `qr_token` | |
| orders_orderitem | `orderitem_quantity_positive`, `orderitem_price_positive`, `orderitem_line_total_correct`, `uniq_food_per_order` | line total must equal price × quantity |
| payments_payment | `payment_amount_positive`, `one_success_payment_per_order`, `uniq_gateway_payment_id`, unique `gateway_order_id` | no duplicate transactions; one successful payment per order |
| accounts_user | unique `email`, unique `roll_number` (NULLs allowed) | |
| accounts_studentprofile | `student_year_between_1_and_6`, one profile per user | |

## Indexes (besides primary keys, foreign keys and unique constraints)

| Index | Serves |
|---|---|
| `orders_order (user_id, created_at DESC)` | student order history |
| `orders_order (status, created_at DESC)` | admin order queues, dashboard |
| `order_created_at_idx` | sales reports (date-range scans) |
| `food_category_active_idx (category, is_active)` | menu by category |
| `inventory_stockmovement (food_item, created_at DESC)` | stock history |
| `payments_payment (status, created_at DESC)` | payment lists |
| `notifications (user, is_read, created_at DESC)` | unread badge and list |
| `announcement (is_active, created_at DESC)` | active announcements |
| `pickups_pickupslot (date)` | slot listing by day |

## Concurrency design
- `transaction.atomic()` wraps every state change (`apps/*/services.py`).
- `SELECT ... FOR UPDATE` row locks, always taken in the same order **order → pickup slot → inventory rows sorted by id**, so two orders listing the same items in opposite order cannot deadlock.
- Locks protect: stock (placing and cancelling orders), slot capacity, QR scanning, payment verification.
- Verified with real threads on PostgreSQL (`tests/test_concurrency.py`). As a sanity check, removing the slot and inventory locks made those tests fail (12 of 12 requests succeeded for 5 items / 3 seats) — so the tests do detect the problem; check constraints alone cannot stop lost updates.
