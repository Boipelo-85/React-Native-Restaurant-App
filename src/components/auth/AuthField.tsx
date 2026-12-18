import { forwardRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputInstance, type TextInputProps } from 'react-native';
import { AppText as Text } from '@/components/common/AppText';
import { KataleEatsTheme as theme } from '@/theme/katale-eats';

type AuthFieldProps = Omit<TextInputProps, 'style'> & {
  label: string;
  error?: string;
};

export const AuthField = forwardRef<TextInputInstance, AuthFieldProps>(function AuthField(
  { label, error, secureTextEntry, accessibilityLabel, ...inputProps },
  ref,
) {
  const [visible, setVisible] = useState(false);
  const secure = Boolean(secureTextEntry && !visible);

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.inputShell, error ? styles.inputError : null]}>
        <TextInput
          ref={ref}
          {...inputProps}
          accessibilityLabel={accessibilityLabel ?? label}
          secureTextEntry={secure}
          style={styles.input}
          placeholderTextColor="#8f99a5"
          selectionColor={theme.color.primary}
        />
        {secureTextEntry ? (
          <Pressable
            accessibilityLabel={visible ? 'Hide password' : 'Show password'}
            accessibilityRole="button"
            hitSlop={6}
            onPress={() => setVisible((current) => !current)}
            style={styles.toggle}
          >
            <Text style={styles.toggleText}>{visible ? 'Hide' : 'Show'}</Text>
          </Pressable>
        ) : null}
      </View>
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    </View>
  );
});

const styles = StyleSheet.create({
  field: { marginTop: 11 },
  label: { color: '#263648', fontSize: 12, fontWeight: '700', marginBottom: 6 },
  inputShell: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#dbe4ee',
    backgroundColor: '#f8fafc',
  },
  inputError: { borderColor: '#c54040' },
  input: { flex: 1, minHeight: 44, paddingHorizontal: 13, color: '#1d2a39', fontSize: 13 },
  toggle: { minWidth: 48, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  toggleText: { color: theme.color.primary, fontSize: 11, fontWeight: '700' },
  error: { color: '#b63131', fontSize: 10, lineHeight: 15, marginTop: 4 },
});
