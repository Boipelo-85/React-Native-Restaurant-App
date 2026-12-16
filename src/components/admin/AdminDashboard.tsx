import { AppText as Text } from "@/components/common/AppText";
import { Link } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";

import { getDashboardData, type DashboardData } from "@/services/orderService";
import { AdminLayout } from "./AdminLayout";

const empty: DashboardData = {
  revenueToday: "R 0.00",
  ordersToday: 0,
  averageOrderValue: "R 0.00",
  pendingOrders: 0,
  dailyRevenue: [],
  popularItems: [],
  recentOrders: [],
};
const metricInfo = [
  { label: "TODAY’S REVENUE", key: "revenueToday" as const, icon: "↗" },
  { label: "ORDERS TODAY", key: "ordersToday" as const, icon: "▤" },
  { label: "AVG. ORDER VALUE", key: "averageOrderValue" as const, icon: "◉" },
  { label: "PENDING ORDERS", key: "pendingOrders" as const, icon: "◷" },
];
const statusColors: Record<string, [string, string]> = {
  pending: ["#fbf0e5", "#b96c32"],
  preparing: ["#eaf3ed", "#3d805d"],
  out_for_delivery: ["#e9eff8", "#4d6e9f"],
  completed: ["#eef0ec", "#62675e"],
  cancelled: ["#f9e9e7", "#a64732"],
};

export function AdminDashboard() {
  const [data, setData] = useState<DashboardData>(empty);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const refresh = useCallback(async () => {
    try {
      setLoadError("");
      setData(await getDashboardData());
    } catch {
      setLoadError(
        "Could not refresh dashboard data. Check the database setup and try again.",
      );
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    const initialLoad = setTimeout(() => void refresh(), 0);
    const interval = setInterval(() => void refresh(), 60_000);
    return () => {
      clearTimeout(initialLoad);
      clearInterval(interval);
    };
  }, [refresh]);

  const maxRevenue = Math.max(
    1,
    ...data.dailyRevenue.map((item) => item.total),
  );
  return (
    <AdminLayout
      title="Dashboard overview"
      description="Restaurant orders and revenue at a glance."
    >
      {loadError ? <Text style={styles.error}>{loadError}</Text> : null}
      <View style={styles.dashboardActions}>
        <Text style={styles.updated}>Updates automatically every minute</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => void refresh()}
          style={styles.refreshButton}
        >
          <Text style={styles.refreshText}>
            {loading ? "Loading…" : "Refresh dashboard"}
          </Text>
        </Pressable>
        <Link href="/admin/orders" style={styles.ordersLink}>
          Open orders →
        </Link>
      </View>
      <View style={styles.metricGrid}>
        {metricInfo.map((metric, index) => (
          <View key={metric.label} style={styles.metric}>
            <View style={styles.metricTop}>
              <Text style={styles.metricLabel}>{metric.label}</Text>
              <View style={styles.metricIcon}>
                <Text style={styles.metricIconText}>{metric.icon}</Text>
              </View>
            </View>
            <Text style={styles.metricValue}>
              {loading ? "—" : data[metric.key]}
            </Text>
            <Text
              style={[
                styles.metricChange,
                {
                  color:
                    index === 3 && data.pendingOrders ? "#bd6438" : "#77776f",
                },
              ]}
            >
              {loading ? "Loading…" : index === 3 ? "Awaiting action" : "Today"}
            </Text>
          </View>
        ))}
      </View>

      <View style={styles.chartRow}>
        <View style={[styles.panel, styles.chartPanel]}>
          <View style={styles.panelHeading}>
            <View>
              <Text style={styles.panelTitle}>Revenue overview</Text>
              <Text style={styles.panelSub}>
                Daily revenue for the last 7 days
              </Text>
            </View>
            <Text style={styles.live}>LIVE</Text>
          </View>
          {loading ? (
            <ActivityIndicator color="#a44732" style={{ height: 155 }} />
          ) : data.dailyRevenue.length === 0 ? (
            <Text style={styles.empty}>No order data yet.</Text>
          ) : (
            <>
              <View style={styles.chart}>
                <View style={styles.axis}>
                  <Text style={styles.axisLabel}>
                    R{Math.round(maxRevenue).toLocaleString()}
                  </Text>
                  <Text style={styles.axisLabel}>
                    R{Math.round(maxRevenue / 2).toLocaleString()}
                  </Text>
                  <Text style={styles.axisLabel}>R0</Text>
                </View>
                <View style={styles.plot}>
                  {[0, 1, 2].map((i) => (
                    <View
                      key={i}
                      style={[
                        styles.gridline,
                        { top: `${i * 50}%` as `${number}%` },
                      ]}
                    />
                  ))}
                  <View style={styles.bars}>
                    {data.dailyRevenue.map((item, i) => (
                      <View key={item.day} style={styles.barColumn}>
                        <View
                          style={[
                            styles.bar,
                            {
                              height:
                                `${Math.max(4, (item.total / maxRevenue) * 100)}%` as `${number}%`,
                              backgroundColor:
                                i === data.dailyRevenue.length - 1
                                  ? "#b9472f"
                                  : "#edd8d0",
                            },
                          ]}
                        />
                      </View>
                    ))}
                  </View>
                </View>
              </View>
              <View style={styles.weekLabels}>
                {data.dailyRevenue.map((item) => (
                  <Text key={item.day} style={styles.weekLabel}>
                    {new Date(`${item.day}T12:00:00`).toLocaleDateString(
                      "en-ZA",
                      { weekday: "short" },
                    )}
                  </Text>
                ))}
              </View>
            </>
          )}
        </View>
        <View style={[styles.panel, styles.popularPanel]}>
          <View style={styles.panelHeading}>
            <View>
              <Text style={styles.panelTitle}>Popular items</Text>
              <Text style={styles.panelSub}>Top sellers this week</Text>
            </View>
          </View>
          {data.popularItems.length === 0 ? (
            <Text style={styles.empty}>
              {loading ? "Loading…" : "No items sold this week."}
            </Text>
          ) : (
            data.popularItems.map((item, index) => (
              <View key={item.name} style={styles.popular}>
                <Text style={styles.rank}>
                  {String(index + 1).padStart(2, "0")}
                </Text>
                <View style={styles.foodThumb}>
                  <Text>✦</Text>
                </View>
                <Text style={styles.foodName}>{item.name}</Text>
                <Text style={styles.sold}>{item.sold} sold</Text>
              </View>
            ))
          )}
        </View>
      </View>

      <View style={styles.panel}>
        <View style={styles.panelHeading}>
          <View>
            <Text style={styles.panelTitle}>Recent orders</Text>
            <Text style={styles.panelSub}>
              Latest orders from your restaurant
            </Text>
          </View>
          <Text style={styles.live}>AUTO REFRESH · 1 MIN</Text>
        </View>
        <View style={styles.tableHead}>
          <Text style={[styles.tableLabel, { flex: 1.2 }]}>ORDER</Text>
          <Text style={[styles.tableLabel, { flex: 2 }]}>CUSTOMER</Text>
          <Text style={[styles.tableLabel, { flex: 1 }]}>ITEMS</Text>
          <Text style={[styles.tableLabel, { flex: 1 }]}>TOTAL</Text>
          <Text style={[styles.tableLabel, { flex: 1.2 }]}>STATUS</Text>
        </View>
        {loading ? (
          <ActivityIndicator color="#a44732" style={{ padding: 25 }} />
        ) : data.recentOrders.length === 0 ? (
          <Text style={styles.empty}>No orders yet.</Text>
        ) : (
          data.recentOrders.map((order) => {
            const tone = statusColors[order.status] ?? statusColors.pending;
            return (
              <View key={order.id} style={styles.tableRow}>
                <Text style={[styles.orderId, { flex: 1.2 }]}>{order.id}</Text>
                <Text style={[styles.customer, { flex: 2 }]} numberOfLines={1}>
                  {order.customer}
                </Text>
                <Text style={[styles.rowMuted, { flex: 1 }]}>
                  {order.itemCount} items
                </Text>
                <Text style={[styles.total, { flex: 1 }]}>{order.total}</Text>
                <View style={{ flex: 1.2, alignItems: "flex-start" }}>
                  <Text
                    style={[
                      styles.badge,
                      { backgroundColor: tone[0], color: tone[1] },
                    ]}
                  >
                    {order.status}
                  </Text>
                </View>
              </View>
            );
          })
        )}
      </View>
    </AdminLayout>
  );
}

const styles = StyleSheet.create({
  error: {
    color: "#a6372a",
    backgroundColor: "#faece8",
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
    fontSize: 12,
  },
  dashboardActions: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 12,
    marginBottom: 14,
  },
  updated: { fontSize: 10, color: "#88887e", marginRight: "auto" },
  refreshButton: {
    borderWidth: 1,
    borderColor: "#e5e5df",
    borderRadius: 7,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  refreshText: { fontSize: 10, fontWeight: "700", color: "#a44732" },
  ordersLink: { fontSize: 11, fontWeight: "700", color: "#a44732" },
  metricGrid: { flexDirection: "row", flexWrap: "wrap", gap: 14 },
  metric: {
    flexGrow: 1,
    flexBasis: 190,
    minWidth: 160,
    backgroundColor: "#fff",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#ecece8",
    padding: 18,
  },
  metricTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  metricLabel: {
    fontSize: 9,
    letterSpacing: 0.8,
    fontWeight: "700",
    color: "#898980",
  },
  metricIcon: {
    width: 28,
    height: 28,
    borderRadius: 9,
    backgroundColor: "#f8f4f0",
    alignItems: "center",
    justifyContent: "center",
  },
  metricIconText: { fontSize: 14, color: "#a2543d" },
  metricValue: {
    fontSize: 26,
    fontWeight: "700",
    color: "#282823",
    marginTop: 13,
  },
  metricChange: { fontSize: 10, fontWeight: "600", marginTop: 6 },
  chartRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 14,
    marginTop: 16,
    marginBottom: 1,
  },
  panel: {
    backgroundColor: "#fff",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#ecece8",
    padding: 19,
    marginBottom: 15,
    flexGrow: 1,
  },
  chartPanel: { flexBasis: 340 },
  popularPanel: { flexBasis: 280 },
  panelHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  panelTitle: { fontSize: 14, fontWeight: "700", color: "#2d2d28" },
  panelSub: { fontSize: 10, color: "#94948b", marginTop: 5 },
  live: {
    fontSize: 9,
    letterSpacing: 0.5,
    color: "#6a8971",
    fontWeight: "700",
  },
  chart: { height: 155, flexDirection: "row" },
  axis: { justifyContent: "space-between", paddingRight: 10 },
  axisLabel: { fontSize: 9, color: "#a3a39a" },
  plot: { flex: 1, justifyContent: "flex-end", position: "relative" },
  gridline: {
    position: "absolute",
    left: 0,
    right: 0,
    borderTopWidth: 1,
    borderColor: "#f0f0ec",
  },
  bars: {
    height: "100%",
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-around",
  },
  barColumn: {
    height: "100%",
    width: "10%",
    justifyContent: "flex-end",
    alignItems: "center",
  },
  bar: { width: "58%", borderTopLeftRadius: 3, borderTopRightRadius: 3 },
  weekLabels: {
    marginLeft: 35,
    marginTop: 9,
    flexDirection: "row",
    justifyContent: "space-around",
  },
  weekLabel: { fontSize: 9, color: "#9b9b92" },
  empty: { fontSize: 11, color: "#929289", paddingVertical: 20 },
  popular: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 11,
    borderTopWidth: 1,
    borderTopColor: "#f2f2ee",
  },
  rank: { width: 19, fontSize: 10, color: "#a1a198" },
  foodThumb: {
    width: 31,
    height: 31,
    borderRadius: 8,
    backgroundColor: "#f7eee7",
    alignItems: "center",
    justifyContent: "center",
  },
  foodName: { fontSize: 10, color: "#42423d", fontWeight: "600", flex: 1 },
  sold: { fontSize: 9, color: "#929289" },
  tableHead: {
    flexDirection: "row",
    paddingVertical: 10,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: "#f0f0ec",
  },
  tableLabel: {
    fontSize: 9,
    color: "#9b9b92",
    letterSpacing: 0.7,
    fontWeight: "700",
  },
  tableRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderColor: "#f2f2ee",
  },
  orderId: { fontSize: 10, fontWeight: "700", color: "#46463f" },
  customer: { fontSize: 10, color: "#46463f" },
  rowMuted: { fontSize: 10, color: "#87877e" },
  total: { fontSize: 10, fontWeight: "600", color: "#46463f" },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 20,
    fontSize: 9,
    fontWeight: "600",
  },
});
