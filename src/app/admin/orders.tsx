import { AdminLayout } from "@/components/admin/AdminLayout";
import { listOrders, updateOrderStatus } from "@/services/orderService";
import { useCallback, useEffect, useState } from "react";
import {
    ActivityIndicator,
    Pressable,
    StyleSheet,
    TextInput,
    View, } from "react-native";
import { AppText as Text } from '@/components/common/AppText';

const statuses = [
  "pending",
  "preparing",
  "out_for_delivery",
  "completed",
  "cancelled",
];
const filters = [
  "all",
  "pending",
  "preparing",
  "out_for_delivery",
  "completed",
  "cancelled",
] as const;
type OrderRow = {
  id: string;
  order_number: number;
  status: string;
  payment_status: string;
  total: number | string;
  currency: string;
  notes: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  fulfillment_type: string;
  delivery_address: Record<string, unknown>;
  created_at: string;
  order_status_history?: {
    id: number;
    previous_status: string | null;
    new_status: string;
    changed_at: string;
  }[];
  order_items?: {
    item_name: string;
    quantity: number;
    unit_price: number | string;
    line_total?: number | string;
    options_snapshot?: { name: string; price: number | string }[];
    special_instructions: string;
  }[];
};

export default function OrdersPage() {
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<(typeof filters)[number]>("all");
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      setOrders((await listOrders()) as OrderRow[]);
      setMessage("");
    } catch {
      setMessage(
        "Could not load orders. Check the database connection and permissions.",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);
  useEffect(() => {
    const initialLoad = setTimeout(() => void refresh(), 0);
    const timer = setInterval(() => void refresh(), 30000);
    return () => {
      clearTimeout(initialLoad);
      clearInterval(timer);
    };
  }, [refresh]);
  async function progress(id: string, current: string) {
    const next = statuses[statuses.indexOf(current) + 1];
    if (!next || next === "cancelled") return;
    try {
      await updateOrderStatus(id, next as never);
      await refresh();
    } catch {
      setMessage("Could not update order status.");
    }
  }
  async function cancel(id: string) {
    try {
      await updateOrderStatus(id, "cancelled");
      await refresh();
    } catch {
      setMessage("Could not cancel this order.");
    }
  }
  const visibleOrders = orders.filter(
    (order) =>
      (filter === "all" || order.status === filter) &&
      `${order.order_number} ${order.customer_name} ${order.customer_email} ${order.customer_phone}`
        .toLowerCase()
        .includes(search.toLowerCase().trim()),
  );
  return (
    <AdminLayout
      title="Orders"
      description="Review incoming orders, open details, and move orders through preparation."
    >
      <View style={styles.panel}>
        <View style={styles.header}>
          <Text style={styles.heading}>Order history</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => void refresh()}
            disabled={refreshing}
            style={styles.refreshButton}
          >
            <Text style={styles.refreshText}>
              {refreshing ? "Refreshing…" : "Refresh"}
            </Text>
          </Pressable>
        </View>
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search order number or customer"
          placeholderTextColor="#999"
          style={styles.search}
        />
        <View style={styles.filters}>
          {filters.map((value) => (
            <Pressable
              key={value}
              onPress={() => setFilter(value)}
              style={[styles.filter, filter === value && styles.filterSelected]}
            >
              <Text
                style={[
                  styles.filterText,
                  filter === value && styles.filterTextSelected,
                ]}
              >
                {value === "all"
                  ? `All (${orders.length})`
                  : `${value} (${orders.filter((order) => order.status === value).length})`}
              </Text>
            </Pressable>
          ))}
        </View>
        {message ? <Text style={styles.message}>{message}</Text> : null}
        {loading ? (
          <ActivityIndicator color="#a44732" style={{ padding: 24 }} />
        ) : visibleOrders.length === 0 ? (
          <Text style={styles.empty}>
            {orders.length === 0
              ? "No orders to show yet."
              : "No orders match these filters."}
          </Text>
        ) : (
          visibleOrders.map((order) => (
            <View key={order.id} style={styles.order}>
              <View style={styles.orderTop}>
                <View>
                  <Text style={styles.orderId}>
                    Order #{order.order_number}
                  </Text>
                  <Text style={styles.date}>
                    {new Date(order.created_at).toLocaleString()}
                  </Text>
                </View>
                <View style={{ alignItems: "flex-end" }}>
                  <Text style={styles.total}>
                    {order.currency} {Number(order.total).toFixed(2)}
                  </Text>
                  <Text style={styles.payBadge}>{order.payment_status}</Text>
                </View>
              </View>
              <Text style={styles.customerDetails}>
                {order.customer_name || "Customer"} ·{" "}
                {order.customer_email || order.customer_phone} ·{" "}
                {order.fulfillment_type}
              </Text>
              {Object.keys(order.delivery_address ?? {}).length > 0 && (
                <Text style={styles.customerDetails}>
                  Delivery: {Object.values(order.delivery_address).join(", ")}
                </Text>
              )}
              <View style={styles.items}>
                {order.order_items?.map((item, index) => (
                  <View key={`${order.id}-${index}`}>
                    <Text style={styles.item}>
                      {item.quantity} × {item.item_name}{" "}
                      <Text style={styles.itemPrice}>
                        R {Number(item.unit_price).toFixed(2)}
                      </Text>
                    </Text>
                    {!!item.options_snapshot?.length && (
                      <Text style={styles.itemNote}>
                        Options: {item.options_snapshot.map((option) => option.name).join(" · ")}
                      </Text>
                    )}
                    {item.special_instructions ? (
                      <Text style={styles.itemNote}>
                        {item.special_instructions}
                      </Text>
                    ) : null}
                  </View>
                ))}
              </View>
              {!!order.notes && (
                <Text style={styles.notes}>Note: {order.notes}</Text>
              )}
              {!!order.order_status_history?.length && (
                <Text style={styles.history}>
                  Status history:{" "}
                  {order.order_status_history
                    .map((event) => event.new_status)
                    .join("  →  ")}
                </Text>
              )}
              <View style={styles.bottom}>
                <Text style={styles.status}>
                  Status: <Text style={styles.statusValue}>{order.status}</Text>
                </Text>
                <View style={styles.orderActions}>
                  {!["completed", "cancelled"].includes(order.status) && (
                    <Pressable
                      onPress={() => void progress(order.id, order.status)}
                      style={styles.button}
                    >
                      <Text style={styles.buttonText}>
                        {order.status === "out_for_delivery"
                          ? "Complete order"
                          : "Move to next status →"}
                      </Text>
                    </Pressable>
                  )}
                  {!["completed", "cancelled"].includes(order.status) && (
                    <Pressable onPress={() => void cancel(order.id)}>
                      <Text style={styles.cancelText}>Cancel</Text>
                    </Pressable>
                  )}
                </View>
              </View>
            </View>
          ))
        )}
      </View>
    </AdminLayout>
  );
}

const styles = StyleSheet.create({
  panel: {
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#ecece8",
    borderRadius: 14,
    padding: 20,
    marginBottom: 16,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  heading: { fontSize: 14, fontWeight: "700", color: "#2d2d28" },
  refreshButton: {
    borderWidth: 1,
    borderColor: "#e5e5df",
    borderRadius: 7,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  refreshText: { fontSize: 10, fontWeight: "700", color: "#a44732" },
  search: {
    height: 42,
    borderWidth: 1,
    borderColor: "#e5e5df",
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 12,
    color: "#292923",
    marginBottom: 10,
  },
  filters: { flexDirection: "row", flexWrap: "wrap", gap: 7, marginBottom: 14 },
  filter: {
    borderWidth: 1,
    borderColor: "#e5e5df",
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  filterSelected: { backgroundColor: "#fbefeb", borderColor: "#a94430" },
  filterText: { fontSize: 10, color: "#686860", textTransform: "capitalize" },
  filterTextSelected: { fontWeight: "700", color: "#a94430" },
  message: { fontSize: 12, color: "#a44732", marginBottom: 10 },
  empty: { fontSize: 12, color: "#88887e", paddingVertical: 18 },
  order: { paddingVertical: 17, borderTopWidth: 1, borderTopColor: "#efefeb" },
  orderTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  orderId: { fontSize: 12, fontWeight: "700", color: "#35352f" },
  date: { fontSize: 10, color: "#898980", marginTop: 4 },
  total: { fontSize: 12, fontWeight: "700", color: "#35352f" },
  payBadge: {
    fontSize: 9,
    fontWeight: "700",
    color: "#6a6a60",
    textTransform: "capitalize",
    marginTop: 3,
  },
  customerDetails: { fontSize: 10, color: "#77776f", marginTop: 9 },
  items: { marginTop: 12, gap: 5 },
  item: { fontSize: 11, color: "#57574f" },
  itemPrice: { color: "#88887e" },
  itemNote: { fontSize: 10, color: "#898980", marginLeft: 18, marginTop: 2 },
  notes: { fontSize: 10, color: "#94543e", marginTop: 9 },
  history: {
    fontSize: 10,
    color: "#77776f",
    marginTop: 9,
    textTransform: "capitalize",
  },
  bottom: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 14,
  },
  orderActions: { flexDirection: "row", alignItems: "center", gap: 13 },
  status: { fontSize: 10, color: "#77776f" },
  statusValue: {
    fontWeight: "700",
    color: "#45453f",
    textTransform: "capitalize",
  },
  button: {
    backgroundColor: "#a94430",
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 7,
  },
  buttonText: { fontSize: 10, fontWeight: "700", color: "#fff" },
  cancelText: { fontSize: 10, color: "#9e3f35", fontWeight: "600" },
});
