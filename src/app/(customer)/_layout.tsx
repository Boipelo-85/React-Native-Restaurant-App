import { useAuth } from "@/hooks/useAuth";
import { Redirect, Stack, usePathname } from "expo-router";

export default function CustomerLayout() {
  const pathname = usePathname();
  const { sessionExpired } = useAuth();

  if (sessionExpired && pathname === "/checkout") {
    return (
      <Redirect
        href={{
          pathname: "/login",
          params: { expired: "1", next: "checkout" },
        }}
      />
    );
  }

  return <Stack screenOptions={{ headerShown: false }} />;
}
