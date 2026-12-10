// Types mirror the Django serializers (apps/*/serializers.py). Decimal values arrive as strings.

export type Role = "STUDENT" | "CANTEEN_ADMIN" | "SUPER_ADMIN";

export interface StudentProfile {
  department: string;
  year_of_study: number | null;
}

export interface User {
  id: number;
  email: string;
  first_name: string;
  last_name: string;
  phone: string;
  roll_number: string | null;
  role: Role;
  is_active: boolean;
  date_joined: string;
  profile: StudentProfile | null;
}

export interface LoginResponse {
  access: string;
  refresh: string;
  user: User;
}

export interface Paginated<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface Category {
  id: number;
  name: string;
  description: string;
  is_active: boolean;
  item_count: number;
}

export interface FoodItem {
  id: number;
  category: number;
  category_name: string;
  name: string;
  description: string;
  price: string;
  image: string | null;
  is_vegetarian: boolean;
  preparation_minutes: number;
  is_active: boolean;
  available_quantity: number;
  is_available: boolean;
}

export interface PickupSlot {
  id: number;
  date: string;
  start_time: string;
  end_time: string;
  capacity: number;
  booked_count: number;
  available_capacity: number;
  is_active: boolean;
}

export type OrderStatus = "PENDING_PAYMENT" | "CONFIRMED" | "PREPARING" | "READY" | "COMPLETED" | "CANCELLED";
export type PaymentStatus = "NOT_STARTED" | "CREATED" | "SUCCESS" | "FAILED" | "REFUND_PENDING";

export interface OrderItem {
  food_item: number;
  item_name: string;
  unit_price: string;
  quantity: number;
  line_total: string;
}

export interface Order {
  id: number;
  order_number: string;
  status: OrderStatus;
  status_display: string;
  payment_status: PaymentStatus;
  total_amount: string;
  notes: string;
  pickup_slot: number;
  pickup_date: string;
  pickup_start: string;
  pickup_end: string;
  customer_email: string;
  customer_name: string;
  items: OrderItem[];
  qr_used_at: string | null;
  cancelled_reason: string;
  created_at: string;
  updated_at: string;
}

export interface Payment {
  id: number;
  order: number;
  order_number: string;
  gateway_order_id: string;
  gateway_payment_id: string;
  amount: string;
  currency: string;
  status: PaymentStatus;
  created_at: string;
}

export interface PaymentInitiateResponse {
  payment: Payment;
  gateway_key_id: string;
  amount_paise: number;
  mock_mode: boolean;
}

export interface Notification {
  id: number;
  kind: "ORDER" | "PAYMENT" | "STOCK" | "SYSTEM";
  title: string;
  message: string;
  order: number | null;
  is_read: boolean;
  created_at: string;
}

export interface Announcement {
  id: number;
  title: string;
  message: string;
  is_active: boolean;
  expires_at: string | null;
  created_at: string;
}

export interface InventoryRow {
  food_item_id: number;
  food_item_name: string;
  category_name: string;
  quantity: number;
  low_stock_threshold: number;
  is_low: boolean;
  updated_at: string;
}

export interface StockMovement {
  id: number;
  food_item: number;
  food_item_name: string;
  change: number;
  quantity_after: number;
  reason: string;
  order: number | null;
  created_by: number | null;
  created_at: string;
}

export interface DashboardStats {
  date: string;
  orders_today: number;
  revenue_today: string;
  pending_payment: number;
  to_prepare: number;
  ready_for_pickup: number;
  completed_today: number;
}

export type SalesPeriod = "daily" | "weekly" | "monthly";

export interface SalesReport {
  period: SalesPeriod;
  start: string;
  end: string;
  totals: { orders: number; revenue: string };
  series: { bucket: string; orders: number; revenue: string }[];
}

export interface TopItem {
  food_item_id: number;
  name: string;
  quantity_sold: number;
  revenue: string;
}

export interface PlatformStats {
  students: number;
  canteen_admins: number;
  inactive_users: number;
  total_orders: number;
  orders_by_status: Record<string, number>;
  total_revenue: string;
  payments_by_status: Record<string, number>;
  last_7_days_orders: number;
}

export interface ActivityLog {
  id: number;
  actor: number | null;
  actor_email: string | null;
  action: string;
  target_type: string;
  target_id: string;
  details: Record<string, unknown>;
  created_at: string;
}

/** Error body produced by apps/core/exceptions.py */
export interface ApiErrorBody {
  error: { code: string; message: string; details: unknown };
}
