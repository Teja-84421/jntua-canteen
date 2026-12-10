# Frontend (Stage 3)

React 18 · TypeScript · Vite · Tailwind CSS · React Router 7 · Axios · React Hook Form + Zod · Lucide · Recharts · Vitest + React Testing Library.

## Structure (`frontend/src`)

| Folder | Purpose |
|---|---|
| `services/` | All HTTP calls. `api.ts` = the one Axios instance (base URL from `VITE_API_BASE_URL`, JWT header, **single-flight refresh** + retry on 401). One file per backend area (`auth`, `food`, `orders`, `payments`, `pickups`, `notifications`, `admin`). |
| `types/api.ts` | TypeScript interfaces that mirror the Django serializers. |
| `schemas/` | Zod schemas used by React Hook Form (client-side validation; the server validates again). |
| `contexts/` | `AuthContext` (session restored from the real `/auth/me/`), `CartContext`, `ToastContext`. |
| `routes/` | `ProtectedRoute` (role guard), `GuestRoute`, `AppRoutes` (admin/super pages are lazy-loaded). |
| `layouts/` | Student shell (top nav + mobile tab bar), shared admin/super sidebar shell, auth layout. |
| `pages/` | `auth/`, `student/`, `admin/` (canteen), `super/`. |
| `components/` | Reusable UI (`ui/Button, Field, Modal, Pagination, Feedback…`), `FoodCard`, `QuantityStepper`, order timeline, charts, admin order modal/board. |
| `hooks/` | `useAsync` (loading/error/reload), `usePolling`, `usePayment`, `useReorder`, `useDebounce`, `useUnreadCount`. |
| `utils/` | Error parsing (backend error format), formatting, token storage, cart validation, reorder. |
| `test/` | Vitest suites. |

## Pages

- **Auth:** Login, Register.
- **Student:** Dashboard, Menu (search/category/veg/in-stock/sort/pagination), Food detail, Cart, Checkout (slot picker), Order detail/confirmation (timeline, QR, pay, cancel, reorder), Orders (history + status filter), Notifications (+ announcements), Profile (edit + change password).
- **Canteen admin (`/admin`):** Dashboard (stats, incoming orders, Recharts), Orders, Verify pickup (QR), Food & categories (CRUD, image upload, hide/show), Inventory (stock, low-stock warning, history, adjust), Pickup slots, Announcements, Reports (daily/weekly/monthly, popular items).
- **Super admin (`/super`):** Platform overview, Users (students / canteen admins / super admins, activate/deactivate, create staff), All orders (read-only), Payments, Activity log.

## Backend APIs used
Everything in `docs/api-documentation.md` except `change-password` UI details noted there; the frontend never invents response shapes — types come from the serializers.
Order creation sends **only** `{pickup_slot, items:[{food_item, quantity}], notes}`; the server computes prices and totals.

## Payment flow
1. `POST /payments/initiate/` → server creates the gateway order and returns key, amount, `mock_mode`.
2. **Razorpay mode** (keys set in the backend): Razorpay Checkout opens in the browser (card data is entered in Razorpay's window only). On success the three Razorpay values go to `POST /payments/verify/`; the backend recomputes the HMAC signature.
3. **Development mode** (`PAYMENT_MOCK_MODE`, no keys): the UI calls `POST /payments/mock-confirm/` — a backend endpoint that exists only in mock mode and runs the same server-side verification. The UI labels this "Test mode".
4. The order is shown as paid **only after the backend answers `SUCCESS`**. Cancelled/failed payments show a message and a retry button; unpaid orders are released by the backend after the payment window.

## Live updates
The backend has no WebSocket/Channels support, so the UI polls (only while the tab is visible): order page 10 s, admin lists/dashboard 15 s, student lists 15–20 s, notification bell 30 s.

## Known limitations (honest list)
- **Razorpay live checkout is untested here.** The Razorpay branch needs test keys and internet; only the mock-gateway branch was exercised end to end. Backend signature verification is covered by backend tests.
- **Pickup reminders** are not implemented: the backend does not generate them.
- **"Featured" and "Recently ordered"** on the dashboard are derived from real data (newest in-stock items; the student's past orders) because the backend has no featured flag / endpoint.
- **Camera QR scanning** uses the browser's `BarcodeDetector` (Chrome/Edge/Android). It was not tried with a physical camera here; pasting/typing the code was verified. Unsupported browsers show a message.
- **Refunds** are only flagged (`REFUND_PENDING`); no refund is sent to Razorpay (backend scope).
- **Uploaded food images** are stored in `backend/media/` and served only when `DJANGO_DEBUG=True`. Production hosting with an ephemeral disk (e.g. Render) needs cloud storage — a backend task.
- **Canteen dashboard** shows "Orders today" (the staff analytics API has no all-time order count; the super-admin overview does).
- **Taxes/fees:** the backend charges none, so the UI shows "None".
- Tokens are kept in `localStorage` (readable by scripts on the page); short access-token lifetime and refresh rotation limit the impact.
- Dev-tooling `npm audit` findings (Vite 5 / Vitest dev server) remain; production dependencies have 0 known vulnerabilities.
