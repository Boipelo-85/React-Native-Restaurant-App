import { AdminLayout } from "@/components/admin/AdminLayout";
import { listAdminCustomers, type AdminCustomer } from "@/services/adminCustomerService";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { AppText as Text } from '@/components/common/AppText';

export default function CustomersPage() {
  const [customers, setCustomers] = useState<AdminCustomer[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  const refresh = useCallback(async (targetPage = page) => {
    setLoading(true);
    try {
      const result = await listAdminCustomers(targetPage);
      setCustomers(result.items);
      setHasMore(result.hasMore);
      setPage(result.page);
      setMessage("");
    } catch {
      setMessage("Could not load customers. Check the database connection and permissions.");
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    const initialLoad = setTimeout(() => void refresh(1), 0);
    return () => clearTimeout(initialLoad);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <AdminLayout
      title="Customers"
      description="People who have ordered from your restaurant."
    >
      <View style={styles.panel}>
        <View style={styles.header}>
          <Text style={styles.heading}>Customer accounts</Text>
          <Pressable accessibilityRole="button" onPress={() => void refresh()} style={styles.refreshButton}>
            <Text style={styles.refreshText}>{loading ? "Loading…" : "Refresh"}</Text>
          </Pressable>
        </View>
        {message ? <Text style={styles.message}>{message}</Text> : null}
        {loading && customers.length === 0 ? (
          <ActivityIndicator color="#a44732" style={{ padding: 24 }} />
        ) : customers.length === 0 ? (
          <Text style={styles.empty}>No customer accounts yet.</Text>
        ) : (
          <>
            <View style={styles.tableHead}>
              <Text style={[styles.tableLabel, { flex: 2 }]}>NAME</Text>
              <Text style={[styles.tableLabel, { flex: 3 }]}>EMAIL</Text>
              <Text style={[styles.tableLabel, { flex: 1.4 }]}>PHONE</Text>
              <Text style={[styles.tableLabel, { flex: 1 }]}>ORDERS</Text>
            </View>
            {customers.map((customer) => (
              <View key={customer.id} style={styles.row}>
                <Text style={[styles.cell, { flex: 2 }]}>{`${customer.name} ${customer.surname}`.trim() || customer.display_name || "—"}</Text>
                <Text style={[styles.cell, { flex: 3 }]} numberOfLines={1}>{customer.email}</Text>
                <Text style={[styles.cell, { flex: 1.4 }]}>{customer.contact_number || "—"}</Text>
                <Text style={[styles.cell, { flex: 1 }]}>{customer.order_count}</Text>
              </View>
            ))}
            <View style={styles.pager}>
              <Pressable disabled={page <= 1 || loading} onPress={() => void refresh(page - 1)}>
                <Text style={[styles.pagerText, (page <= 1 || loading) && styles.pagerDisabled]}>← Previous</Text>
              </Pressable>
              <Text style={styles.pagerText}>Page {page}</Text>
              <Pressable disabled={!hasMore || loading} onPress={() => void refresh(page + 1)}>
                <Text style={[styles.pagerText, (!hasMore || loading) && styles.pagerDisabled]}>Next →</Text>
              </Pressable>
            </View>
          </>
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
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 14 },
  heading: { fontSize: 14, fontWeight: "700", color: "#2d2d28" },
  refreshButton: { borderWidth: 1, borderColor: "#e5e5df", borderRadius: 7, paddingHorizontal: 12, paddingVertical: 8 },
  refreshText: { fontSize: 10, fontWeight: "700", color: "#a44732" },
  message: { fontSize: 12, color: "#a44732", marginBottom: 10 },
  empty: { fontSize: 12, color: "#88887e", paddingVertical: 18 },
  tableHead: { flexDirection: "row", paddingVertical: 10, borderTopWidth: 1, borderBottomWidth: 1, borderColor: "#f0f0ec" },
  tableLabel: { fontSize: 9, color: "#9b9b92", letterSpacing: 0.7, fontWeight: "700" },
  row: { flexDirection: "row", alignItems: "center", paddingVertical: 12, borderBottomWidth: 1, borderColor: "#f2f2ee", gap: 8 },
  cell: { fontSize: 11, color: "#46463f" },
  pager: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 14 },
  pagerText: { fontSize: 11, fontWeight: "700", color: "#a44732" },
  pagerDisabled: { color: "#c3c3ba" },
});
