import { Link, router } from "expo-router";
import { useState } from "react";
import {
    ActivityIndicator,
    Pressable,
    StyleSheet,
    TextInput,
    View, } from "react-native";
import { AppText as Text } from '@/components/common/AppText';

import { isSupabaseConfigured, signInAdmin } from "@/services/authService";
import { BrandWordmark } from "@/components/common/BrandWordmark";

export default function AdminSignIn() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit() {
    setError("");
    if (!isSupabaseConfigured) {
      setError("Supabase is not connected. Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY (or EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY) to the project root .env, then restart Expo.");
      return;
    }
    setBusy(true);
    try {
      const result = await signInAdmin(email, password);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      router.replace("/admin/dashboard");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Administrator sign in failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.page}>
      <View style={styles.card}>
        <BrandWordmark style={styles.brand} />
        <Text style={styles.title}>Administrator sign in</Text>
        <Text style={styles.copy}>
          Use your authorised administrator account.
        </Text>
        <Text style={styles.label}>EMAIL ADDRESS</Text>
        <TextInput
          accessibilityLabel="Email address"
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
          style={styles.input}
          placeholder="admin@restaurant.com"
          placeholderTextColor="#aaa99f"
        />
        <Text style={styles.label}>PASSWORD</Text>
        <TextInput
          accessibilityLabel="Password"
          autoCapitalize="none"
          autoComplete="current-password"
          secureTextEntry
          value={password}
          onChangeText={setPassword}
          style={styles.input}
          placeholder="Enter your password"
          placeholderTextColor="#aaa99f"
          onSubmitEditing={submit}
        />
        {!!error && (
          <Text accessibilityRole="alert" style={styles.error}>
            {error}
          </Text>
        )}
        <Pressable
          accessibilityRole="button"
          disabled={busy || !email || !password}
          onPress={submit}
          style={({ pressed }) => [
            styles.button,
            (pressed || busy) && { opacity: 0.8 },
            (!email || !password) && styles.disabled,
          ]}
        >
          {busy ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.buttonText}>Sign in securely</Text>
          )}
        </Pressable>
        <Link href="/" style={styles.link}>
          ← Back to app
        </Link>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: "#f7f7f4",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  card: {
    width: "100%",
    maxWidth: 430,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#e9e9e5",
    borderRadius: 18,
    padding: 32,
    alignItems: "stretch",
  },
  brand: {
    alignSelf: "center",
    marginBottom: 8,
  },
  title: {
    fontSize: 23,
    fontWeight: "700",
    color: "#292923",
    marginTop: 32,
    textAlign: "center",
  },
  copy: {
    fontSize: 13,
    lineHeight: 20,
    textAlign: "center",
    color: "#77776f",
    marginTop: 8,
    marginBottom: 25,
  },
  label: {
    fontSize: 9,
    letterSpacing: 0.9,
    fontWeight: "700",
    color: "#77776f",
    marginTop: 12,
    marginBottom: 7,
  },
  input: {
    height: 46,
    borderWidth: 1,
    borderColor: "#e5e5df",
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 13,
    color: "#292923",
    backgroundColor: "#fff",
  },
  button: {
    height: 46,
    borderRadius: 8,
    backgroundColor: "#a94430",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 20,
  },
  disabled: { backgroundColor: "#c6a49a" },
  buttonText: { fontSize: 13, fontWeight: "700", color: "#fff" },
  error: { fontSize: 12, color: "#ae362a", marginTop: 12 },
  link: { fontSize: 12, color: "#a44732", marginTop: 23, textAlign: "center" },
});
