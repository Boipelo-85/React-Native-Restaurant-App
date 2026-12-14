import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type ViewStyle } from 'react-native';

import { CustomerHeader } from './CustomerHeader';

export function CustomerPage({ children, restaurantName, contentStyle }: { children: ReactNode; restaurantName?: string; contentStyle?: ViewStyle }) {
  return (
    <View style={styles.page}>
      <CustomerHeader restaurantName={restaurantName} />
      <ScrollView contentContainerStyle={[styles.content, contentStyle]} keyboardShouldPersistTaps="handled">
        <View style={styles.inner}>{children}</View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#fbf8f3' },
  content: { alignItems: 'center', paddingHorizontal: 18, paddingTop: 24, paddingBottom: 40 },
  inner: { width: '100%', maxWidth: 820 },
});
