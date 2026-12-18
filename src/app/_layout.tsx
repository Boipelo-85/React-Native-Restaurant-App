import {
    RobotoCondensed_400Regular,
    RobotoCondensed_600SemiBold,
    RobotoCondensed_700Bold,
} from "@expo-google-fonts/roboto-condensed";
import { useFonts } from "expo-font";
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import * as WebBrowser from "expo-web-browser";
import { useColorScheme } from "react-native";

import { AnimatedSplashOverlay } from "@/components/common/animated-icon";
import { AuthProvider } from "@/hooks/useAuth";
import { CartProvider } from "@/store/cart-context";

SplashScreen.preventAutoHideAsync();
WebBrowser.maybeCompleteAuthSession();

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const [fontsLoaded] = useFonts({
    RobotoCondensedRegular: RobotoCondensed_400Regular,
    RobotoCondensedSemiBold: RobotoCondensed_600SemiBold,
    RobotoCondensedBold: RobotoCondensed_700Bold,
  });

  if (!fontsLoaded) return null;

  return (
    <ThemeProvider value={colorScheme === "dark" ? DarkTheme : DefaultTheme}>
      <AuthProvider>
        <CartProvider>
          <AnimatedSplashOverlay />
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="(customer)" />
            <Stack.Screen name="(admin)" />
            <Stack.Screen name="(auth)" />
          </Stack>
        </CartProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
