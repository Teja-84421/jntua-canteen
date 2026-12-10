import { OrdersBoard } from "../../components/OrdersBoard";
import { PageHeader } from "../../components/ui/Layout";

export default function AdminOrdersPage() {
  return (
    <div>
      <PageHeader title="Orders" subtitle="Filter, open and process orders. The list refreshes every 15 seconds." />
      <OrdersBoard />
    </div>
  );
}
