import { AppText as Text } from "@/components/common/AppText";
import { BrandWordmark } from "@/components/common/BrandWordmark";
import { Link, router, usePathname } from "expo-router";
import type { ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useAuth } from "@/hooks/useAuth";

//links for the admin section
const links = [
  { href: "/admin/dashboard", label: "Overview", icon: "⌂" },
  { href: "/admin/foods", label: "Food items", icon: "◈" },
  { href: "/admin/orders", label: "Orders", icon: "▤" },
  { href: "/admin/customers", label: "Customers", icon: "☺" },
  { href: "/admin/restaurant", label: "Restaurant", icon: "◉" },
] as const;

export function AdminLayout({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const { signOut } = useAuth();

  async function leaveAdmin() {
    let signOutError: string | undefined;
    try {
      await signOut();
    } catch (reason) {
      signOutError = reason instanceof Error ? reason.message : "Sign out could not reach the server.";
    } finally {
      router.replace({
        pathname: "/login",
        params: signOutError ? { signOutError } : undefined,
      });
    }
  }

  return (
    <View style={styles.page}>
      <View style={styles.sidebar}>
        <View style={styles.brand}>
          <View>
            <BrandWordmark compact />
            <Text style={styles.brandCaption}>RESTAURANT ADMIN</Text>
          </View>
        </View>
        <Text style={styles.navCaption}>WORKSPACE</Text>
        {links.map((item) => {
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              style={[styles.navItem, active && styles.navItemActive]}
            >
              <Text style={[styles.navIcon, active && styles.navActiveText]}>
                {item.icon}
              </Text>
              <Text style={[styles.navLabel, active && styles.navActiveText]}>
                {item.label}
              </Text>
            </Link>
          );
        })}
        <Link href="/" style={styles.customerLink}>
          View customer menu →
        </Link>
        <View style={styles.sidebarBottom}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>A</Text>
          </View>
          <View style={styles.account}>
            <Text style={styles.adminName}>Administrator</Text>
            <Text style={styles.adminEmail}>Admin account</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Sign out"
            onPress={() => void leaveAdmin()}
          >
            <Text style={styles.signOut}>↗</Text>
          </Pressable>
        </View>
      </View>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        <View style={styles.topbar}>
          <Text style={styles.breadcrumb}>
            WORKSPACE /{" "}
            <Text style={styles.breadcrumbCurrent}>{title.toUpperCase()}</Text>
          </Text>
          <View style={styles.status}>
            <View style={styles.statusDot} />
            <Text style={styles.statusText}>Administrator verified</Text>
          </View>
        </View>
        <View style={styles.heading}>
          <View>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.description}>{description}</Text>
          </View>
          <Text style={styles.date}>
            {new Date()
              .toLocaleDateString("en-ZA", {
                weekday: "short",
                day: "2-digit",
                month: "short",
                year: "numeric",
              })
              .toUpperCase()}
          </Text>
        </View>
        {children}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, flexDirection: "row", backgroundColor: "#f7f7f4" },
  sidebar: {
    width: 248,
    backgroundColor: "#fff",
    borderRightWidth: 1,
    borderRightColor: "#e9e9e5",
    padding: 22,
    paddingTop: 28,
  },
  brand: { marginBottom: 48 },
  brandCaption: {
    fontSize: 9,
    letterSpacing: 1.3,
    color: "#8d8d84",
    marginTop: 3,
  },
  navCaption: {
    fontSize: 10,
    letterSpacing: 1.2,
    color: "#a1a198",
    fontWeight: "700",
    marginBottom: 12,
    marginLeft: 10,
  },
  navItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 10,
    marginBottom: 4,
  },
  navItemActive: { backgroundColor: "#fbefeb" },
  customerLink: { color: "#a63f2b", fontSize: 11, fontWeight: "700", paddingHorizontal: 10, paddingVertical: 13 },
  navIcon: { fontSize: 18, width: 22, color: "#86867e", textAlign: "center" },
  navLabel: { fontSize: 13, color: "#65655e", fontWeight: "500" },
  navActiveText: { color: "#a63f2b", fontWeight: "700" },
  sidebarBottom: {
    marginTop: "auto",
    paddingTop: 18,
    borderTopWidth: 1,
    borderTopColor: "#eee",
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
  },
  account: { flex: 1 },
  signOut: { fontSize: 16, color: "#8b8b83", padding: 6 },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#ead6cd",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: "#793a2d", fontWeight: "700" },
  adminName: { fontSize: 12, fontWeight: "700", color: "#333" },
  adminEmail: { fontSize: 10, color: "#8b8b83", marginTop: 3 },
  scroll: { flex: 1 },
  content: {
    paddingHorizontal: 36,
    paddingBottom: 48,
    maxWidth: 1440,
    width: "100%",
    alignSelf: "center",
  },
  topbar: {
    height: 64,
    borderBottomWidth: 1,
    borderBottomColor: "#e9e9e5",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  breadcrumb: {
    fontSize: 10,
    letterSpacing: 1,
    color: "#99998f",
    fontWeight: "600",
  },
  breadcrumbCurrent: { color: "#46463f" },
  status: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    borderWidth: 1,
    borderColor: "#e5e6dc",
    borderRadius: 20,
    paddingHorizontal: 11,
    paddingVertical: 7,
    backgroundColor: "#fff",
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#51a678",
  },
  statusText: { fontSize: 11, color: "#55574f" },
  heading: {
    paddingTop: 30,
    paddingBottom: 24,
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
  },
  title: {
    fontSize: 28,
    fontWeight: "700",
    color: "#24241f",
    letterSpacing: -0.5,
  },
  description: { fontSize: 13, color: "#818178", marginTop: 7 },
  date: {
    fontSize: 10,
    letterSpacing: 0.7,
    color: "#8b8b81",
    paddingBottom: 4,
  },
});
