import { StyleSheet, View } from "react-native";
import { AppText as Text } from '@/components/common/AppText';
import { AdminLayout } from "./AdminLayout";

export function AdminSection({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <AdminLayout title={title} description={description}>
      <View style={styles.card}>
        <Text style={styles.body}>
          Connect the admin API to load and save this information.
        </Text>
      </View>
    </AdminLayout>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 24,
    borderWidth: 1,
    borderColor: "#e8e8e5",
  },
  body: { color: "#77776f", fontSize: 14 },
});
