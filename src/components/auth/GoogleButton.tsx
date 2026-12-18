import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { AppText as Text } from '@/components/common/AppText';

export function GoogleButton({ busy, onPress }: { busy: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Continue with Google"
      accessibilityState={{ disabled: busy, busy }}
      disabled={busy}
      onPress={onPress}
      style={({ pressed }) => [styles.button, (pressed || busy) && styles.pressed]}
    >
      <View style={styles.googleMark}><Text style={styles.googleG}>G</Text></View>
      {busy ? <ActivityIndicator color="#29394c" /> : <Text style={styles.label}>Continue with Google</Text>}
    </Pressable>
  );
}

export function AuthDivider() {
  return (
    <View accessibilityLabel="Or continue with email" style={styles.divider}>
      <View style={styles.rule} /><Text style={styles.or}>or</Text><View style={styles.rule} />
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 48,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#dbe4ee',
    backgroundColor: '#fff',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 18,
  },
  pressed: { opacity: 0.72 },
  googleMark: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: '#4285f4', alignItems: 'center', justifyContent: 'center' },
  googleG: { color: '#4285f4', fontSize: 14, fontWeight: '900' },
  label: { color: '#273648', fontSize: 12, fontWeight: '700' },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 16 },
  rule: { flex: 1, height: 1, backgroundColor: '#e4eaf1' },
  or: { color: '#8b98a8', fontSize: 11 },
});
