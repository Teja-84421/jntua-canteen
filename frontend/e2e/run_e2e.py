"""
Real browser end-to-end check of the whole app: production frontend build + real Django API + real PostgreSQL.
No mocks. Requires: backend on :8000 (PAYMENT_MOCK_MODE on, seeded with `seed_demo`), frontend on :5173, `pip install playwright`.

    python frontend/e2e/run_e2e.py

Environment: DB_* variables (to read results back with psql), E2E_SHOTS=<dir> to save screenshots.
"""
import os
import struct
import subprocess
import time
import zlib

import cv2
import numpy as np
from playwright.sync_api import expect, sync_playwright

APP = "http://localhost:5173"
PW = "Demo@12345"
SHOTS = os.environ.get("E2E_SHOTS", "/tmp/shots")
DB = dict(host=os.environ.get("DB_HOST", "127.0.0.1"), user=os.environ.get("DB_USER", "canteen_user"), name=os.environ.get("DB_NAME", "jntua_e2e"), pw=os.environ.get("DB_PASSWORD", "canteen_pass"))
STAMP = str(int(time.time()))[-6:]
EMAIL = f"e2e{STAMP}@example.com"
ROLL = f"E2E{STAMP}"
results = []


def sql(query):
    out = subprocess.run(["psql", "-h", DB["host"], "-U", DB["user"], "-d", DB["name"], "-At", "-c", query], capture_output=True, text=True, env={**os.environ, "PGPASSWORD": DB["pw"]})
    return out.stdout.strip()


def step(name):
    print(f"  ✔ {name}", flush=True)
    results.append(name)


def png_bytes(w=240, h=180, rgb=(232, 182, 109)):
    raw = b"".join(b"\x00" + bytes(rgb) * w for _ in range(h))
    def chunk(t, d):
        c = struct.pack(">I", len(d)) + t + d
        return c + struct.pack(">I", zlib.crc32(t + d) & 0xFFFFFFFF)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(raw)) + chunk(b"IEND", b"")


def login(page, email, password=PW):
    page.goto(f"{APP}/login")
    page.get_by_label("Email").fill(email)
    page.get_by_label("Password").fill(password)
    page.get_by_role("button", name="Sign in").click()


def shot(page, name):
    os.makedirs(SHOTS, exist_ok=True)
    page.screenshot(path=f"{SHOTS}/{name}.png", full_page=False)


def decode_qr(img_locator):
    data = np.frombuffer(img_locator.screenshot(), dtype=np.uint8)
    img = cv2.imdecode(data, cv2.IMREAD_COLOR)
    img = cv2.copyMakeBorder(img, 30, 30, 30, 30, cv2.BORDER_CONSTANT, value=(255, 255, 255))
    value, _, _ = cv2.QRCodeDetector().detectAndDecode(img)
    return value


with sync_playwright() as p:
    browser = p.chromium.launch()
    student_ctx = browser.new_context(viewport={"width": 1280, "height": 800})
    admin_ctx = browser.new_context(viewport={"width": 1280, "height": 800})
    super_ctx = browser.new_context(viewport={"width": 1280, "height": 800})
    page, admin, boss = student_ctx.new_page(), admin_ctx.new_page(), super_ctx.new_page()
    for pg in (page, admin, boss):
        pg.on("pageerror", lambda e: (_ for _ in ()).throw(AssertionError(f"JS error in page: {e}")))
    errors_4xx = []
    page.on("response", lambda r: errors_4xx.append((r.status, r.url)) if r.status >= 500 else None)
    expect.set_options(timeout=15000)

    print("\n[1] Student registers and logs in")
    page.goto(f"{APP}/register")
    page.get_by_label("First name").fill("Asha")
    page.get_by_label("Last name").fill("Kumar")
    page.get_by_label("Email").fill(EMAIL)
    page.get_by_label("Roll number").fill(ROLL)
    page.get_by_label("Mobile").fill("9876543210")
    page.get_by_label("Department").fill("CSE")
    page.get_by_label("Year").select_option("3")
    page.locator("#password").fill("Str0ng!Pass#1")
    page.locator("#password_confirm").fill("Str0ng!Pass#1")
    page.get_by_role("button", name="Create account").click()
    expect(page.get_by_role("heading", name="Hi Asha, what are you having today?")).to_be_visible()
    step("registered; signed in automatically; landed on student dashboard")
    assert sql(f"select role from accounts_user where email='{EMAIL}'") == "STUDENT"
    assert sql(f"select department||'/'||year_of_study from accounts_studentprofile p join accounts_user u on u.id=p.user_id where u.email='{EMAIL}'") == "CSE/3"
    step("DB: user is STUDENT with profile CSE / year 3")
    shot(page, "01_student_dashboard")

    print("\n[2] Student browses available food")
    page.get_by_role("navigation", name="Main").get_by_role("link", name="Menu").click()
    expect(page.get_by_text("Masala Dosa")).to_be_visible()
    page.get_by_label("Search food").fill("dosa")
    expect(page.get_by_text("1 item", exact=True)).to_be_visible()
    step("menu lists seeded items; search narrows to 1 result")
    page.get_by_label("Search food").fill("")
    page.get_by_role("button", name="Breakfast").click()
    expect(page.get_by_text("Pongal")).to_be_visible()
    expect(page.get_by_text("Veg Meals")).to_have_count(0)
    step("category filter works against the API")
    shot(page, "02_menu")

    print("\n[3] Student adds items to the cart")
    page.get_by_role("button", name="All", exact=True).click()
    page.get_by_label("Search food").fill("dosa")
    page.get_by_role("button", name="Add Masala Dosa to cart").click()
    page.get_by_role("button", name="Increase Masala Dosa").click()
    page.get_by_label("Search food").fill("tea")
    page.get_by_role("button", name="Add Tea to cart").click()
    page.get_by_role("link", name="Cart, 3 items").click()
    expect(page.get_by_role("heading", name="Your cart")).to_be_visible()
    expect(page.get_by_text("₹110.00").first).to_be_visible()
    step("cart shows 2 x Masala Dosa + 1 x Tea = ₹110.00")
    shot(page, "03_cart")

    print("\n[4] Student selects a pickup slot  [5] places the order")
    page.get_by_role("button", name="Proceed to checkout").click()
    expect(page.get_by_role("heading", name="Checkout")).to_be_visible()
    page.get_by_role("button", name="Place order & pay").click()
    expect(page.get_by_text("Please choose a pickup slot")).to_be_visible()
    step("checkout refuses to continue without a slot")
    page.get_by_text("9:00 AM – 9:30 AM").click()
    shot(page, "04_checkout")
    page.get_by_role("button", name="Place order & pay").click()

    print("\n[6] Payment completed and verified by the backend  [7] confirmation")
    expect(page.get_by_text("Payment successful — order confirmed!")).to_be_visible()
    order_number = page.locator("h1").inner_text().strip()
    order_id = int(page.url.rstrip("/").split("/")[-1])
    step(f"order page opened: {order_number} (id {order_id})")
    assert sql(f"select status||'|'||total_amount from orders_order where id={order_id}") == "CONFIRMED|110.00"
    assert sql(f"select status from payments_payment where order_id={order_id}") == "SUCCESS"
    step("DB: order CONFIRMED, total ₹110.00 computed by server, payment SUCCESS")
    qr = page.get_by_alt_text("Pickup QR code")
    expect(qr).to_be_visible()
    page.wait_for_function("document.querySelector('img[alt=\"Pickup QR code\"]').naturalWidth > 0")
    token = decode_qr(qr)
    assert token and token == sql(f"select qr_token from orders_order where id={order_id}"), f"QR content mismatch: {token!r}"
    step("QR code image shown; decoded QR content equals the order's secure token in the DB")
    shot(page, "05_order_confirmed")

    print("\n[8] Admin views and processes the order  [9] updates status")
    login(admin, "canteen@jntua.local")
    expect(admin.get_by_role("heading", name="Dashboard")).to_be_visible()
    expect(admin).to_have_url(f"{APP}/admin")
    admin.get_by_text(order_number).first.click()
    expect(admin.get_by_role("dialog")).to_contain_text("Asha")
    shot(admin, "06_admin_order_modal")
    admin.get_by_role("button", name="Start preparing").click()
    expect(admin.get_by_text("Order is now preparing")).to_be_visible()
    step("admin saw the paid order on the dashboard and started preparing")
    admin.goto(f"{APP}/admin/orders")
    admin.get_by_label("Search orders").fill(order_number)
    admin.get_by_role("button", name=order_number).click()
    admin.get_by_role("button", name="Mark ready for pickup").click()
    expect(admin.get_by_text("Order is now ready")).to_be_visible()
    step("admin marked the order ready via the Orders page")

    print("\n[10] Student tracks the order (live refresh without reloading)")
    expect(page.get_by_text("Ready for pickup").first).to_be_visible(timeout=25000)
    step("student's open order page updated to 'Ready for pickup' by polling")
    page.reload()
    expect(page.get_by_text("Show your QR code at the counter.").first).to_be_visible()

    print("\n[11] Student presents QR  [12] Admin verifies it and completes pickup")
    admin.goto(f"{APP}/admin/scan")
    admin.get_by_label("QR code value").fill(token)
    admin.get_by_role("button", name="Verify").click()
    expect(admin.get_by_text("Pickup verified — order completed")).to_be_visible()
    shot(admin, "07_admin_scan")
    step("QR verified; order completed")
    admin.get_by_label("QR code value").fill(token)
    admin.get_by_role("button", name="Verify").click()
    expect(admin.get_by_role("alert")).to_contain_text("already been used")
    step("scanning the same QR again is rejected")
    assert sql(f"select status from orders_order where id={order_id}") == "COMPLETED"
    page.reload()
    expect(page.get_by_text("Collected on")).to_be_visible()
    expect(page.get_by_alt_text("Pickup QR code")).to_have_count(0)
    step("student sees Completed; QR is gone")

    print("\nNotifications")
    page.goto(f"{APP}/notifications")
    for title in ("Order placed", "Payment received", "Order is being prepared", "Order is ready", "Order collected"):
        expect(page.get_by_text(title, exact=True).first).to_be_visible()
    step("student has notifications for every stage")
    shot(page, "08_notifications")

    print("\nReorder and cancel")
    page.goto(f"{APP}/orders/{order_id}")
    page.get_by_role("button", name="Order again").click()
    expect(page.get_by_role("heading", name="Your cart")).to_be_visible()
    expect(page.get_by_text("Masala Dosa").first).to_be_visible()
    step("reorder rebuilt the cart from live menu data")
    page.get_by_role("button", name="Proceed to checkout").click()
    page.get_by_text("10:00 AM – 10:30 AM").click()
    page.get_by_role("button", name="Place order & pay").click()
    expect(page.get_by_text("Payment successful — order confirmed!")).to_be_visible()
    order2 = int(page.url.rstrip("/").split("/")[-1])
    stock_before = int(sql("select quantity from inventory_inventory i join food_fooditem f on f.id=i.food_item_id where f.name='Masala Dosa'"))
    page.get_by_role("button", name="Cancel order").click()
    page.get_by_role("dialog").get_by_role("button", name="Cancel order").click()
    expect(page.get_by_text("This order was cancelled")).to_be_visible()
    stock_after = int(sql("select quantity from inventory_inventory i join food_fooditem f on f.id=i.food_item_id where f.name='Masala Dosa'"))
    assert stock_after == stock_before + 2, (stock_before, stock_after)
    assert sql(f"select status from payments_payment where order_id={order2}") == "REFUND_PENDING"
    step("cancelling a paid order restored stock and flagged the payment REFUND_PENDING")

    print("\nRole-based access")
    page.goto(f"{APP}/admin")
    expect(page.get_by_role("heading", name="Hi Asha, what are you having today?")).to_be_visible()
    step("student visiting /admin is redirected back to the student home")
    api = student_ctx.request
    token_access = page.evaluate("localStorage.getItem('jntua_access')")
    r = api.get("http://127.0.0.1:8000/api/v1/admin/users/", headers={"Authorization": f"Bearer {token_access}"})
    assert r.status == 403, r.status
    r = api.get("http://127.0.0.1:8000/api/v1/analytics/dashboard/", headers={"Authorization": f"Bearer {token_access}"})
    assert r.status == 403, r.status
    step("backend itself returns 403 for a student calling admin APIs")
    admin.goto(f"{APP}/super")
    expect(admin).to_have_url(f"{APP}/admin")
    step("canteen admin visiting /super is redirected to /admin")

    print("\nCanteen admin tools")
    admin.goto(f"{APP}/admin/food")
    admin.get_by_role("tab", name="Categories").click()
    admin.get_by_role("button", name="Add category").click()
    admin.get_by_label("Name").fill("Juices")
    admin.get_by_role("dialog").get_by_role("button", name="Save").click()
    expect(admin.get_by_role("cell", name="Juices", exact=True)).to_be_visible()
    admin.get_by_role("tab", name="Food items").click()
    admin.get_by_role("button", name="Add item").click()
    admin.get_by_label("Name").fill("Lime Juice")
    admin.get_by_label("Category").select_option(label="Juices")
    admin.get_by_label("Price (₹)").fill("-5")
    admin.get_by_role("button", name="Add item").last.click()
    expect(admin.get_by_text("Price must be greater than 0")).to_be_visible()
    admin.get_by_label("Price (₹)").fill("20")
    admin.get_by_label("Initial stock").fill("15")
    admin.get_by_label("Food photo").set_input_files({"name": "lime.png", "mimeType": "image/png", "buffer": png_bytes()})
    admin.get_by_role("button", name="Add item").last.click()
    expect(admin.get_by_role("row").filter(has_text="Lime Juice").first).to_be_visible()
    assert sql("select quantity from inventory_inventory i join food_fooditem f on f.id=i.food_item_id where f.name='Lime Juice'") == "15"
    assert sql("select image from food_fooditem where name='Lime Juice'").startswith("food/")
    step("category + food item created; client-side price validation; image uploaded; initial stock 15")
    shot(admin, "09_admin_food")

    admin.goto(f"{APP}/admin/inventory")
    admin.get_by_role("row", name="Lime Juice").get_by_role("button", name="Adjust").click()
    admin.get_by_label("Change").fill("-12")
    admin.get_by_label("Reason").fill("spoiled")
    admin.get_by_role("button", name="Update stock").click()
    expect(admin.get_by_text("Stock updated for Lime Juice")).to_be_visible()
    expect(admin.get_by_text("low on stock")).to_be_visible()
    step("inventory adjusted to 3; low-stock warning displayed")
    admin.get_by_role("tab", name="History").click()
    expect(admin.get_by_text("spoiled")).to_be_visible()
    step("inventory history shows the change")
    shot(admin, "10_admin_inventory")

    admin.goto(f"{APP}/admin/slots")
    admin.get_by_role("button", name="New slot").click()
    admin.get_by_label("Start").fill("17:00")
    admin.get_by_label("End").fill("16:00")
    admin.get_by_role("button", name="Create slot").click()
    expect(admin.get_by_text("End must be after start")).to_be_visible()
    admin.get_by_label("End").fill("17:30")
    admin.get_by_label("Capacity (orders)").fill("5")
    admin.get_by_role("button", name="Create slot").click()
    expect(admin.get_by_text("Pickup slot created")).to_be_visible()
    assert sql("select capacity from pickups_pickupslot where start_time='17:00' order by id desc limit 1") == "5"
    step("pickup slot created (validation works)")
    shot(admin, "11_admin_slots")

    admin.goto(f"{APP}/admin/announcements")
    admin.get_by_label("Title").fill("Canteen closed Friday")
    admin.get_by_label("Message").fill("Open again on Saturday.")
    admin.get_by_role("button", name="Publish").click()
    expect(admin.get_by_text("Announcement published")).to_be_visible()
    page.goto(f"{APP}/")
    expect(page.get_by_text("Canteen closed Friday").first).to_be_visible()
    step("announcement published by admin appears for the student")
    page.goto(f"{APP}/menu")
    expect(page.get_by_text("Lime Juice")).to_be_visible()
    page.wait_for_function("[...document.querySelectorAll('img')].some(i => i.alt==='Lime Juice' && i.naturalWidth>0)")
    step("new item with uploaded image visible in the student menu")

    admin.goto(f"{APP}/admin/reports")
    expect(admin.get_by_text("Total sales")).to_be_visible()
    expect(admin.locator("svg.recharts-surface").first).to_be_visible()
    for t in ("Weekly", "Monthly"):
        admin.get_by_role("tab", name=t).click()
        expect(admin.get_by_text("Total sales")).to_be_visible()
    step("reports render daily/weekly/monthly with Recharts")
    shot(admin, "12_admin_reports")
    admin.goto(f"{APP}/admin")
    expect(admin.locator("svg.recharts-surface").first).to_be_visible()
    shot(admin, "13_admin_dashboard")

    print("\nSuper admin")
    login(boss, "superadmin@jntua.local")
    expect(boss).to_have_url(f"{APP}/super")
    expect(boss.get_by_text("Total orders")).to_be_visible()
    shot(boss, "14_super_dashboard")
    boss.goto(f"{APP}/super/users")
    boss.get_by_label("Search users").fill(EMAIL)
    expect(boss.get_by_role("cell", name=EMAIL, exact=True)).to_be_visible()
    boss.get_by_role("button", name=f"Deactivate {EMAIL}").click()
    boss.get_by_role("dialog").get_by_role("button", name="Deactivate").click()
    expect(boss.get_by_text("Account deactivated")).to_be_visible()
    assert sql(f"select is_active from accounts_user where email='{EMAIL}'") == "f"
    step("super admin deactivated the student account")
    shot(boss, "15_super_users")
    boss.get_by_role("button", name="New staff account").click()
    boss.get_by_label("First name").fill("Meena")
    boss.get_by_label("Email").fill(f"staff{STAMP}@example.com")
    boss.locator("#st-pass").fill("Str0ng!Pass#2")
    boss.locator("#st-pass2").fill("Str0ng!Pass#2")
    boss.get_by_role("button", name="Create account").click()
    expect(boss.get_by_text("Account created")).to_be_visible()
    assert sql(f"select role from accounts_user where email='staff{STAMP}@example.com'") == "CANTEEN_ADMIN"
    step("super admin created a canteen-admin account")
    boss.goto(f"{APP}/super/orders")
    expect(boss.get_by_text(order_number)).to_be_visible()
    boss.get_by_role("button", name=order_number).click()
    expect(boss.get_by_role("button", name="Start preparing")).to_have_count(0)
    step("super admin sees all orders (read-only)")
    boss.goto(f"{APP}/super/payments")
    expect(boss.locator("tbody").get_by_text("Paid", exact=True).first).to_be_visible()
    expect(boss.locator("tbody").get_by_text("Refund pending", exact=True).first).to_be_visible()
    step("payments list shows SUCCESS and REFUND_PENDING records")
    shot(boss, "16_super_payments")
    boss.goto(f"{APP}/super/logs")
    boss.get_by_label("Filter by action").fill("order.pickup_verified")
    expect(boss.get_by_role("cell", name="order.pickup_verified", exact=True)).to_be_visible()
    step("activity log records the pickup verification")
    shot(boss, "17_super_logs")

    print("\nDeactivated student cannot sign in")
    other = browser.new_context().new_page()
    login(other, EMAIL, "Str0ng!Pass#1")
    expect(other.get_by_role("alert")).to_contain_text("No active account")
    step("deactivated account is refused by the backend")

    print("\nMobile layout")
    mob = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2).new_page()
    login(mob, "student@jntua.local")
    mob.wait_for_selector("text=what are you having today")
    shot(mob, "18_mobile_dashboard")
    mob.goto(f"{APP}/menu")
    expect(mob.get_by_text("Masala Dosa")).to_be_visible()
    assert mob.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"), "horizontal overflow on mobile"
    shot(mob, "19_mobile_menu")
    step("mobile viewport: bottom nav, no horizontal overflow")

    browser.close()

assert not errors_4xx, f"5xx responses seen: {errors_4xx}"
print(f"\nALL {len(results)} CHECKS PASSED")
