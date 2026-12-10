# API summary (base `/api/v1/`) — full detail in Swagger at `/api/docs/`

| Area | Endpoints | Who |
|---|---|---|
| Auth | `POST auth/register/ login/ refresh/ logout/ change-password/`, `GET/PATCH auth/me/` (students may also set `department`, `year_of_study`) | public / any user |
| Super admin | `GET/POST admin/users/`, `GET admin/users/{id}/`, `POST admin/users/{id}/activate/ deactivate/`, `GET admin/activity-logs/` | super admin |
| Menu | `food/categories/`, `food/items/` (+ `/{id}/`; DELETE = deactivate). Filters: search, category, is_vegetarian, min_price, max_price, available | read public, write staff |
| Inventory | `GET inventory/` (`?low_stock=true`), `POST inventory/{food_id}/adjust/`, `GET inventory/movements/` | canteen staff |
| Slots | `pickups/slots/` (`?date=`), `POST pickups/verify-qr/` | read public (bookable only); write/verify staff |
| Orders | `POST orders/`, `GET orders/` (`?status&date&search`), `GET orders/{id}/`, `POST orders/{id}/cancel/`, `POST orders/{id}/status/`, `GET orders/{id}/qr/` | student (own) / staff (all) |
| Payments | `POST payments/initiate/ verify/ mock-confirm/`, `GET payments/` | student; list also super admin |
| Notifications | `GET notifications/announcements/` (staff: POST/PATCH/DELETE), `GET notifications/`, `GET unread-count/`, `POST {id}/read/`, `POST read-all/` | any user (own) |
| Analytics | `analytics/dashboard/ sales/ top-items/` (staff), `analytics/platform/` (super admin) | |

Place order: `{"pickup_slot": 1, "items": [{"food_item": 3, "quantity": 2}], "notes": ""}`.
Lists are paginated (`count`, `next`, `previous`, `results`) except categories and slots.
