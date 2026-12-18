import { AppText as Text } from '@/components/common/AppText';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

type SignOutConfirmationProps = {
  visible: boolean;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

export function SignOutConfirmation({
  visible,
  busy = false,
  onCancel,
  onConfirm,
}: SignOutConfirmationProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <View style={styles.backdrop}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Dismiss sign-out confirmation"
          disabled={busy}
          onPress={onCancel}
          style={StyleSheet.absoluteFill}
        />
        <View
          accessibilityRole="alert"
          accessibilityViewIsModal
          style={styles.dialog}
        >
          <Text style={styles.title}>Are you sure you want to sign out?</Text>
          <Text style={styles.message}>
            You will need to sign in again to access your account.
          </Text>
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={onCancel}
              style={[styles.button, styles.cancelButton, busy && styles.disabled]}
            >
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={onConfirm}
              style={[styles.button, styles.confirmButton, busy && styles.disabled]}
            >
              <Text style={styles.confirmText}>
                {busy ? 'Signing out…' : 'Sign out'}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    backgroundColor: 'rgba(24, 21, 19, 0.48)',
  },
  dialog: {
    width: '100%',
    maxWidth: 420,
    padding: 24,
    borderRadius: 18,
    backgroundColor: '#fff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 24,
    elevation: 8,
  },
  title: { color: '#302721', fontSize: 20, fontWeight: '700' },
  message: { color: '#71665d', fontSize: 13, lineHeight: 19, marginTop: 8 },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 24,
  },
  button: {
    minHeight: 42,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
    borderRadius: 10,
  },
  cancelButton: { borderWidth: 1, borderColor: '#e5dbcf' },
  cancelText: { color: '#62574f', fontSize: 12, fontWeight: '600' },
  confirmButton: { backgroundColor: '#a74631' },
  confirmText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  disabled: { opacity: 0.6 },
});
