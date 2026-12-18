import { Redirect, Stack, useLocalSearchParams, usePathname } from 'expo-router';
import { AuthLoadingScreen } from '@/components/auth/AuthLoadingScreen';
import { RoleLookupErrorScreen } from '@/components/auth/RoleLookupErrorScreen';
import { useAuth } from '@/hooks/useAuth';
import { decideAuthDestination } from '@/utils/authRouting';

export default function AuthGroupLayout() {
  const { session, role, isLoading, roleLookupError, retryRoleLookup } = useAuth();
  const pathname = usePathname();
  const { next } = useLocalSearchParams<{ next?: string }>();

  if (isLoading) return <AuthLoadingScreen label="Checking your account…" />;
  if (session && roleLookupError) {
    return <RoleLookupErrorScreen onRetry={() => void retryRoleLookup()} />;
  }

  if (session && role && pathname !== '/reset-password' && pathname !== '/auth/callback') {
    const decision = decideAuthDestination({
      authenticated: true,
      roleResolution: { status: 'resolved', role },
      currentArea: 'auth',
      intent: next === 'checkout' ? 'checkout' : 'home',
    });
    if (decision.destination) return <Redirect href={decision.destination} />;
  }

  return <Stack screenOptions={{ headerShown: false }} />;
}
