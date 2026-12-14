import { Redirect, Stack } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { AppText as Text } from '@/components/common/AppText';

import { verifyAdminAccess } from "@/services/authService";

export default function AdminLayout() {
  const [authorized, setAuthorized] = useState<boolean | null>(null);
  useEffect(() => {
    let active = true;
    verifyAdminAccess().then((result) => {
      if (active) setAuthorized(result);
    });
    return () => {
      active = false;
    };
  }, []);

  if (authorized === false) return <Redirect href="/admin-sign-in" />;
  if (authorized === null)
    return (
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#f7f7f4",
        }}
      >
        <ActivityIndicator color="#a63f2b" />
        <Text style={{ marginTop: 12, color: "#77776f" }}>
          Checking administrator access…
        </Text>
      </View>
    );
  return <Stack screenOptions={{ headerShown: false }} />;
}
