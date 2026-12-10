import { OrdersBoard } from "../../components/OrdersBoard";
import { PageHeader } from "../../components/ui/Layout";

export default function SuperOrdersPage() {
  return (
    <div>
      <PageHeader title="All orders" subtitle="Read-only view of every order on the platform." />
      <OrdersBoard readOnly />
    </div>
  );
}
