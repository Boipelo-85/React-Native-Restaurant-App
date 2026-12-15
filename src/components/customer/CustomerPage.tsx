import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View, type ViewStyle } from 'react-native';

import { CustomerHeader } from './CustomerHeader';

export function CustomerPage({ children, restaurantName, contentStyle, keyboardAware = false }: { children: ReactNode; restaurantName?: string; contentStyle?: ViewStyle; keyboardAware?: boolean }) {
  const page = (
    <View style={styles.page}>
      <CustomerHeader restaurantName={restaurantName} />
      <ScrollView contentContainerStyle={[styles.content, contentStyle]} keyboardShouldPersistTaps="handled">
        <View style={styles.inner}>{children}</View>
      </ScrollView>
    </View>
  );
  if (keyboardAware) {
    return <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>{page}</KeyboardAvoidingView>;
  }
  return page;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { flex: 1, backgroundColor: '#fbf8f3' },
  content: { alignItems: 'center', paddingHorizontal: 18, paddingTop: 24, paddingBottom: 40 },
  inner: { width: '100%', maxWidth: 820 },
});
