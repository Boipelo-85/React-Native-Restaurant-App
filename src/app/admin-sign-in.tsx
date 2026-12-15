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

export default function AdminSignIn() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit() {
    setBusy(true);
    setError("");
    const result = await signInAdmin(email, password);
    setBusy(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    router.replace("/admin/dashboard");
  }

  return (
    <View style={styles.page}>
      <View style={styles.card}>
        <View style={styles.mark}>
          <Text style={styles.markText}>F</Text>
        </View>
        <Text style={styles.brand}>Fork & Flame</Text>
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
          disabled={busy || !email || !password || !isSupabaseConfigured}
          onPress={submit}
          style={({ pressed }) => [
            styles.button,
            (pressed || busy) && { opacity: 0.8 },
            (!email || !password || !isSupabaseConfigured) && styles.disabled,
          ]}
        >
          {busy ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.buttonText}>Sign in securely</Text>
          )}
        </Pressable>
        {!isSupabaseConfigured && (
          <View style={styles.notice}>
            <Text style={styles.noticeText}>
              Supabase isn’t connected yet. Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY.
            </Text>
          </View>
        )}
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
  mark: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: "#b9472f",
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
  },
  markText: { fontSize: 25, fontWeight: "800", color: "#fff" },
  brand: {
    fontSize: 13,
    fontWeight: "700",
    color: "#484840",
    marginTop: 12,
    textAlign: "center",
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
  notice: {
    backgroundColor: "#fbf3e8",
    padding: 12,
    borderRadius: 8,
    marginTop: 15,
  },
  noticeText: {
    fontSize: 11,
    lineHeight: 16,
    color: "#895d2c",
    textAlign: "center",
  },
  link: { fontSize: 12, color: "#a44732", marginTop: 23, textAlign: "center" },
});
