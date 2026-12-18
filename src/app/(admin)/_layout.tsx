import { Redirect, Stack } from 'expo-router';
import { useAuth } from '@/hooks/useAuth';
import { AdminMobileNotice } from '@/components/admin/AdminMobileNotice';
import { AuthLoadingScreen } from '@/components/auth/AuthLoadingScreen';

export default function AdminGroupLayout() {
  const { session, isLoading, isAdmin, roleLookupError, sessionExpired } = useAuth();

  if (isLoading) return <AuthLoadingScreen label="Checking dashboard access…" />;
  if (!session) {
    return <Redirect href={sessionExpired ? { pathname: '/login', params: { expired: '1' } } : '/login'} />;
  }
  if (roleLookupError || !isAdmin) {
    return (
      <Redirect
        href={{
          pathname: '/',
          params: roleLookupError
            ? { notice: 'role-lookup-error' }
            : { notice: 'dashboard-access-denied' },
        }}
      />
    );
  }

  if (process.env.EXPO_OS !== 'web') return <AdminMobileNotice />;
  return <Stack screenOptions={{ headerShown: false }} />;
}
