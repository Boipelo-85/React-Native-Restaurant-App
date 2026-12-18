import { Link, router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type TextInputInstance } from 'react-native';
import { AppText as Text } from '@/components/common/AppText';
import { AuthDivider, GoogleButton } from '@/components/auth/GoogleButton';
import { AuthField } from '@/components/auth/AuthField';
import { CustomerPage } from '@/components/customer/CustomerPage';
import { BrandWordmark } from '@/components/common/BrandWordmark';
import { isSupabaseConfigured } from '@/services/supabaseClient';
import { KataleEatsTheme as theme } from '@/theme/katale-eats';
import {
  customerProfileIsComplete,
  getSignedInCustomer,
  registerCustomer,
  resendCustomerConfirmation,
  signInCustomerWithGoogle,
  makeGoogleRedirectUri,
  type CustomerProfile,
} from '@/services/customerAuthService';
import { hasValidationErrors, validateRegistration, type RegistrationFields } from '@/utils/authValidation';
import { decideAuthDestination, type AuthIntent } from '@/utils/authRouting';
import { googleSignInErrorMessage } from '@/utils/googleOAuthFlow';
import { clearGoogleAuthIntent } from '@/utils/googleAuthIntent';
import { useCart } from '@/store/cart-context';

const emptyForm: RegistrationFields = {
  name: '', surname: '', contact_number: '', address: '', email: '', password: '', confirmPassword: '',
};

export default function SignUpScreen() {
  const { next } = useLocalSearchParams<{ next?: string }>();
  const { persistBeforeExternalAuth } = useCart();
  const [form, setForm] = useState(emptyForm);
  const [acceptedPrivacy, setAcceptedPrivacy] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [confirmationEmail, setConfirmationEmail] = useState('');
  const [resendBusy, setResendBusy] = useState(false);
  const surnameRef = useRef<TextInputInstance>(null);
  const contactNumberRef = useRef<TextInputInstance>(null);
  const addressRef = useRef<TextInputInstance>(null);
  const emailRef = useRef<TextInputInstance>(null);
  const passwordRef = useRef<TextInputInstance>(null);
  const confirmPasswordRef = useRef<TextInputInstance>(null);
  const errors = validateRegistration(form, acceptedPrivacy);
  const change = (field: keyof RegistrationFields, value: string) => setForm((current) => ({ ...current, [field]: value }));

  function routeForProfile(profile: CustomerProfile, intent: AuthIntent = next === 'checkout' ? 'checkout' : 'home') {
    const decision = decideAuthDestination({
      authenticated: true,
      roleResolution: { status: 'resolved', role: profile.role },
      currentArea: 'auth',
      intent,
      incompleteGoogleProfile: !customerProfileIsComplete(profile),
    });
    if (decision.destination) router.replace(decision.destination);
  }

  async function submit() {
    setSubmitted(true);
    setError('');
    setNotice('');
    if (hasValidationErrors(errors)) return;
    setBusy(true);
    try {
      const result = await registerCustomer({
        name: form.name.trim(),
        surname: form.surname.trim(),
        contact_number: form.contact_number.trim(),
        address: form.address.trim(),
        email: form.email.trim(),
        password: form.password,
      });
      if (result.confirmationRequired) {
        setConfirmationEmail(form.email.trim());
        setNotice('Check your email to confirm your account. Then return here to sign in.');
      } else if (result.profile) {
        routeForProfile(result.profile);
      } else {
        const customer = await getSignedInCustomer();
        if (customer) routeForProfile(customer.profile);
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'We could not create your account. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function continueWithGoogle() {
    setGoogleBusy(true);
    setError('');
    setNotice('');
    try {
      const intent = next === 'checkout' ? 'checkout' : 'home';
      if (intent === 'checkout') await persistBeforeExternalAuth();
      const result = await signInCustomerWithGoogle(makeGoogleRedirectUri(), intent);
      if (result.status === 'cancelled') {
        setNotice('Google sign-in was cancelled. You can try again when you are ready.');
        return;
      }
      if (result.status === 'dismissed') {
        setNotice('The Google sign-in window was closed before sign-in finished. You can try again.');
        return;
      }
      routeForProfile(result.profile, intent);
      await clearGoogleAuthIntent();
    } catch (reason) {
      setError(googleSignInErrorMessage(reason));
    } finally {
      setGoogleBusy(false);
    }
  }

  async function resendConfirmation() {
    if (!confirmationEmail) return;
    setResendBusy(true);
    setError('');
    try {
      await resendCustomerConfirmation(confirmationEmail);
      setNotice('If that address has a pending account, a confirmation email is on its way.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'We could not resend the email. Please try again later.');
    } finally {
      setResendBusy(false);
    }
  }

  const show = (field: keyof RegistrationFields) => submitted ? errors[field] : undefined;

  return (
    <CustomerPage keyboardAware contentStyle={styles.pageContent}>
      <View style={styles.card}>
        <BrandWordmark style={styles.brandWordmark} />
        <Text style={styles.eyebrow}>ORDER FRESH. EAT WELL.</Text>
        <Text style={styles.title}>{confirmationEmail ? 'Check your email' : 'Create your account'}</Text>
        <Text style={styles.subtitle}>
          {confirmationEmail ? `We sent a confirmation link to ${confirmationEmail}.` : 'Create an account to save your details and order from your table.'}
        </Text>

        {confirmationEmail ? (
          <>
            {!!notice && <Text style={styles.notice}>{notice}</Text>}
            {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
            <Pressable accessibilityRole="button" disabled={resendBusy} onPress={() => void resendConfirmation()} style={styles.secondaryButton}>
              {resendBusy ? <ActivityIndicator color={theme.color.primary} /> : <Text style={styles.secondaryText}>Resend confirmation email</Text>}
            </Pressable>
            <Link href={{ pathname: '/login', params: { next: next === 'checkout' ? 'checkout' : 'home', email: confirmationEmail } }} asChild>
              <Pressable accessibilityRole="link" style={styles.standaloneLink}><Text style={styles.footerLink}>Return to sign in</Text></Pressable>
            </Link>
          </>
        ) : (
          <>
            <AuthField label="Name" value={form.name} onChangeText={(value) => change('name', value)} error={show('name')} autoComplete="given-name" returnKeyType="next" onSubmitEditing={() => surnameRef.current?.focus()} />
            <AuthField ref={surnameRef} label="Surname" value={form.surname} onChangeText={(value) => change('surname', value)} error={show('surname')} autoComplete="family-name" returnKeyType="next" onSubmitEditing={() => contactNumberRef.current?.focus()} />
            <AuthField ref={contactNumberRef} label="Contact number" value={form.contact_number} onChangeText={(value) => change('contact_number', value)} error={show('contact_number')} placeholder="+27 or 0…" keyboardType="phone-pad" autoComplete="tel" returnKeyType="next" onSubmitEditing={() => addressRef.current?.focus()} />
            <AuthField ref={addressRef} label="Address" value={form.address} onChangeText={(value) => change('address', value)} error={show('address')} placeholder="Street, suburb, city" autoComplete="street-address" returnKeyType="next" onSubmitEditing={() => emailRef.current?.focus()} />
            <AuthField ref={emailRef} label="Email" value={form.email} onChangeText={(value) => change('email', value)} error={show('email')} placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="emailAddress" returnKeyType="next" onSubmitEditing={() => passwordRef.current?.focus()} />
            <AuthField ref={passwordRef} label="Password" value={form.password} onChangeText={(value) => change('password', value)} error={show('password')} placeholder="At least 8 characters" secureTextEntry autoCapitalize="none" autoComplete="new-password" textContentType="newPassword" returnKeyType="next" onSubmitEditing={() => confirmPasswordRef.current?.focus()} />
            <AuthField ref={confirmPasswordRef} label="Confirm password" value={form.confirmPassword} onChangeText={(value) => change('confirmPassword', value)} error={show('confirmPassword')} placeholder="Re-enter your password" secureTextEntry autoCapitalize="none" autoComplete="new-password" textContentType="newPassword" returnKeyType="done" onSubmitEditing={() => void submit()} />

            <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: acceptedPrivacy }} onPress={() => setAcceptedPrivacy((current) => !current)} style={styles.privacyRow}>
              <View style={[styles.checkbox, acceptedPrivacy && styles.checkboxSelected]}>{acceptedPrivacy ? <Text style={styles.checkmark}>✓</Text> : null}</View>
              <Text style={styles.privacyText}>I agree to the privacy policy</Text>
            </Pressable>
            {submitted && errors.privacy ? <Text accessibilityRole="alert" style={styles.fieldError}>{errors.privacy}</Text> : null}
            <Text style={styles.cardNote}>You can save a card securely after your first successful Paystack payment. We never store your card number or CVV.</Text>
            {!isSupabaseConfigured ? <Text style={styles.notice}>Connect the app to Supabase using its project URL and publishable key.</Text> : null}
            {!!notice && <Text style={styles.notice}>{notice}</Text>}
            {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
            <Pressable accessibilityRole="button" disabled={busy || !isSupabaseConfigured} onPress={() => void submit()} style={[styles.primaryButton, (busy || !isSupabaseConfigured) && styles.disabled]}>
              {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryText}>Sign up</Text>}
            </Pressable>
            <AuthDivider />
            <GoogleButton busy={googleBusy} onPress={() => void continueWithGoogle()} />
            <View style={styles.footer}>
              <Text style={styles.footerCopy}>Already have an account?</Text>
              <Link href={{ pathname: '/login', params: { next: next === 'checkout' ? 'checkout' : 'home' } }} asChild>
                <Pressable accessibilityRole="link" hitSlop={8}><Text style={styles.footerLink}>Log in</Text></Pressable>
              </Link>
            </View>
          </>
        )}
      </View>
    </CustomerPage>
  );
}

const styles = StyleSheet.create({
  pageContent: { paddingTop: 18, paddingBottom: 36 },
  card: { width: '100%', maxWidth: 470, alignSelf: 'center', backgroundColor: '#fff', borderRadius: 24, padding: 22, borderColor: '#e0e8f1', borderWidth: 1, shadowColor: '#193552', shadowOpacity: 0.08, shadowRadius: 18, shadowOffset: { width: 0, height: 6 }, elevation: 2 },
  brandWordmark: { alignSelf: 'center', marginBottom: 10 },
  eyebrow: { color: '#6a7d92', textAlign: 'center', fontSize: 9, letterSpacing: 1.6, fontWeight: '800' },
  title: { color: '#1f2c3b', textAlign: 'center', fontSize: 25, fontWeight: '800', marginTop: 7 },
  subtitle: { color: '#738194', textAlign: 'center', fontSize: 12, lineHeight: 18, marginTop: 6, marginBottom: 7 },
  privacyRow: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: 11 },
  checkbox: { width: 20, height: 20, borderRadius: 5, borderWidth: 1, borderColor: '#b7c5d4', alignItems: 'center', justifyContent: 'center' },
  checkboxSelected: { backgroundColor: theme.color.primary, borderColor: theme.color.primary },
  checkmark: { color: '#fff', fontSize: 13, fontWeight: '900' },
  privacyText: { color: '#6e7d8d', fontSize: 11 },
  fieldError: { color: '#b63131', fontSize: 10, marginTop: -2 },
  cardNote: { color: '#7c8998', fontSize: 10, lineHeight: 15, marginTop: 9 },
  primaryButton: { minHeight: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.color.primary, marginTop: 16 },
  primaryText: { color: '#fff', fontSize: 13, fontWeight: '800' },
  disabled: { opacity: 0.55 },
  secondaryButton: { minHeight: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', borderColor: theme.color.primary, borderWidth: 1, marginTop: 12 },
  secondaryText: { color: theme.color.primary, fontSize: 12, fontWeight: '700' },
  notice: { color: '#52697e', backgroundColor: '#edf5fc', padding: 11, borderRadius: 10, fontSize: 11, lineHeight: 16, marginTop: 10 },
  error: { color: '#a82e2e', backgroundColor: '#fff0ef', padding: 10, borderRadius: 9, fontSize: 11, lineHeight: 16, marginTop: 10 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, marginTop: 16 },
  footerCopy: { color: '#738194', fontSize: 11 },
  footerLink: { color: theme.color.primary, fontSize: 11, fontWeight: '800' },
  standaloneLink: { alignSelf: 'center', marginTop: 17, paddingVertical: 8 },
});
