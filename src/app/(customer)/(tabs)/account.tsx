import { AppText as Text } from "@/components/common/AppText";
import { SignOutConfirmation } from "@/components/common/SignOutConfirmation";
import { Link, router } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Pressable,
    StyleSheet,
    TextInput,
    View,
} from "react-native";

import { CustomerPage } from "@/components/customer/CustomerPage";
import { useAuth } from "@/hooks/useAuth";
import {
    deleteCustomerAccount,
    getSignedInCustomer,
    listCustomerCards,
    removeCustomerCard,
    setCustomerDefaultCard,
    updateCustomerEmail,
    updateCustomerProfile,
    type CustomerProfile,
    type CustomerSavedCard,
} from "@/services/customerAuthService";

export default function AccountScreen() {
  const { signOut: signOutAuth } = useAuth();
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [form, setForm] = useState({
    name: "",
    surname: "",
    contact_number: "",
    address: "",
  });
  const [email, setEmail] = useState("");
  const [cards, setCards] = useState<CustomerSavedCard[]>([]);
  const [busy, setBusy] = useState(true);
  const [saving, setSaving] = useState(false);
  const [confirmingSignOut, setConfirmingSignOut] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setBusy(true);
    setError("");
    try {
      const customer = await getSignedInCustomer();
      setProfile(customer?.profile ?? null);
      if (customer) {
        setForm({
          name: customer.profile.name,
          surname: customer.profile.surname,
          contact_number: customer.profile.contact_number,
          address: customer.profile.address,
        });
        setEmail(customer.profile.email);
        setCards(await listCustomerCards());
      }
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Could not load your account.",
      );
    } finally {
      setBusy(false);
    }
  }, []);
  useEffect(() => {
    const timer = setTimeout(() => void load(), 0);
    return () => clearTimeout(timer);
  }, [load]);

  async function save() {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      await updateCustomerProfile(form);
      if (email.trim().toLowerCase() !== profile?.email.toLowerCase()) {
        await updateCustomerEmail(email);
        setMessage(
          "Your details were saved. Check your new email address to confirm the email change.",
        );
      } else setMessage("Your details have been saved.");
      await load();
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Could not save your details.",
      );
    } finally {
      setSaving(false);
    }
  }
  async function makeDefault(card: CustomerSavedCard) {
    try {
      await setCustomerDefaultCard(card.id);
      setCards(await listCustomerCards());
      setMessage("Default card updated.");
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Could not update the card.",
      );
    }
  }
  async function deleteCard(card: CustomerSavedCard) {
    try {
      await removeCustomerCard(card.id);
      setCards(await listCustomerCards());
      setMessage("Saved card removed.");
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Could not remove the card.",
      );
    }
  }
  async function leave() {
    setSigningOut(true);
    try {
      await signOutAuth();
      router.replace("/");
    } catch {
      setProfile(null);
      router.replace({
        pathname: "/",
        params: { notice: "sign-out-offline" },
      });
    } finally {
      setConfirmingSignOut(false);
      setSigningOut(false);
    }
  }
  function confirmDelete() {
    Alert.alert(
      "Delete account",
      "This permanently deletes your account and personal data. This cannot be undone.",
      [
        { text: "Keep account", style: "cancel" },
        {
          text: "Delete account",
          style: "destructive",
          onPress: () => void removeAccount(),
        },
      ],
    );
  }
  async function removeAccount() {
    setSaving(true);
    setError("");
    try {
      await deleteCustomerAccount();
      setProfile(null);
      setCards([]);
      setMessage("Your account has been deleted.");
      router.replace("/");
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Could not delete your account.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <CustomerPage>
      <Text style={styles.kicker}>YOUR DETAILS</Text>
      <Text style={styles.title}>Account</Text>
      {busy ? (
        <ActivityIndicator color="#a74631" style={{ marginTop: 30 }} />
      ) : profile ? (
        <View style={styles.card}>
          <Field
            label="FIRST NAME"
            value={form.name}
            set={(v) => setForm({ ...form, name: v })}
          />
          <Field
            label="SURNAME"
            value={form.surname}
            set={(v) => setForm({ ...form, surname: v })}
          />
          <Field
            label="EMAIL"
            value={email}
            set={setEmail}
            keyboardType="email-address"
          />
          <Field
            label="CONTACT NUMBER"
            value={form.contact_number}
            set={(v) => setForm({ ...form, contact_number: v })}
            keyboardType="phone-pad"
          />
          <Field
            label="ADDRESS"
            value={form.address}
            set={(v) => setForm({ ...form, address: v })}
          />
          {!!message && <Text style={styles.success}>{message}</Text>}
          {!!error && (
            <Text accessibilityRole="alert" style={styles.error}>
              {error}
            </Text>
          )}
          <Pressable
            disabled={saving}
            onPress={() => void save()}
            style={styles.button}
          >
            {saving ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.buttonText}>Save details</Text>
            )}
          </Pressable>
          <Text style={styles.section}>Saved cards</Text>
          <Text style={styles.copy}>
            Only the card brand and last four digits are shown. Full card data
            stays with Paystack.
          </Text>
          {cards.length ? (
            cards.map((card) => (
              <View key={card.id} style={styles.cardRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.strong}>
                    {card.brand} •••• {card.last4}
                  </Text>
                  <Text style={styles.copy}>
                    Expires {String(card.expiry_month).padStart(2, "0")}/
                    {card.expiry_year}
                    {card.is_default ? " · Default" : ""}
                  </Text>
                </View>
                {!card.is_default && (
                  <Pressable onPress={() => void makeDefault(card)}>
                    <Text style={styles.cardAction}>Make default</Text>
                  </Pressable>
                )}
                <Pressable onPress={() => void deleteCard(card)}>
                  <Text style={styles.cardAction}>Remove</Text>
                </Pressable>
              </View>
            ))
          ) : (
            <Text style={styles.copy}>
              No saved cards yet. You can choose to save one after a successful
              Paystack payment.
            </Text>
          )}
          <Link href="/orders" style={styles.orderLink}>
            View my orders →
          </Link>
          <Pressable
            disabled={saving || signingOut}
            onPress={() => setConfirmingSignOut(true)}
            style={styles.signOut}
          >
            <Text style={styles.signOutText}>Sign out</Text>
          </Pressable>
          <Pressable
            disabled={saving}
            onPress={confirmDelete}
            style={styles.deleteAccount}
          >
            <Text style={styles.deleteAccountText}>Delete account</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.card}>
          <Text style={styles.section}>Welcome</Text>
          <Text style={styles.copy}>
            Sign in to save your details, place orders, and view your order
            history.
          </Text>
          <Link href="/login" style={styles.orderLink}>
            Sign in →
          </Link>
          <Link href="/register" style={styles.createLink}>
            Create an account
          </Link>
          {!!error && <Text style={styles.error}>{error}</Text>}
        </View>
      )}
      <SignOutConfirmation
        visible={confirmingSignOut}
        busy={signingOut}
        onCancel={() => setConfirmingSignOut(false)}
        onConfirm={() => void leave()}
      />
    </CustomerPage>
  );
}

function Field({
  label,
  value,
  set,
  keyboardType = "default",
}: {
  label: string;
  value: string;
  set: (value: string) => void;
  keyboardType?: "default" | "email-address" | "phone-pad";
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={set}
        keyboardType={keyboardType}
        autoCapitalize={keyboardType === "email-address" ? "none" : "words"}
        autoComplete={keyboardType === "email-address" ? "email" : "off"}
        style={styles.input}
        placeholder={label.toLowerCase()}
        placeholderTextColor="#9b9085"
      />
    </View>
  );
}
const styles = StyleSheet.create({
  kicker: {
    color: "#a44a36",
    fontSize: 9,
    letterSpacing: 1.6,
    fontWeight: "800",
  },
  title: {
    color: "#302721",
    fontSize: 29,
    fontWeight: "900",
    marginTop: 4,
    marginBottom: 15,
  },
  card: {
    width: "100%",
    backgroundColor: "#fff",
    borderColor: "#eee7de",
    borderWidth: 1,
    borderRadius: 18,
    padding: 17,
  },
  copy: { color: "#71665d", fontSize: 11, lineHeight: 17 },
  strong: { color: "#302721", fontWeight: "800" },
  field: { marginTop: 12 },
  label: {
    color: "#766a60",
    fontSize: 9,
    letterSpacing: 1,
    fontWeight: "800",
    marginBottom: 5,
  },
  input: {
    height: 43,
    paddingHorizontal: 11,
    borderRadius: 10,
    borderColor: "#e5dbcf",
    borderWidth: 1,
    color: "#302721",
    fontSize: 12,
  },
  section: {
    color: "#302721",
    fontSize: 16,
    fontWeight: "900",
    marginBottom: 5,
    marginTop: 22,
  },
  cardRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: "#eee7de",
  },
  cardAction: { color: "#a3422e", fontSize: 10, fontWeight: "800" },
  button: {
    minHeight: 45,
    borderRadius: 11,
    backgroundColor: "#a74631",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 16,
  },
  buttonText: { color: "#fff", fontSize: 12, fontWeight: "800" },
  orderLink: {
    color: "#a3422e",
    fontSize: 12,
    fontWeight: "800",
    marginTop: 16,
  },
  createLink: {
    color: "#a3422e",
    fontSize: 12,
    fontWeight: "800",
    marginTop: 12,
  },
  signOut: {
    borderTopWidth: 1,
    borderTopColor: "#eee7de",
    marginTop: 18,
    paddingTop: 14,
  },
  signOutText: { color: "#8a4436", fontSize: 11, fontWeight: "800" },
  deleteAccount: { alignSelf: "flex-start", marginTop: 14, paddingVertical: 4 },
  deleteAccountText: { color: "#9a382b", fontSize: 10, fontWeight: "800" },
  success: { color: "#426544", marginTop: 10, fontSize: 11 },
  error: { color: "#9a382b", marginTop: 10, fontSize: 11 },
});
