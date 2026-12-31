import { Alert, Platform, type AlertButton } from 'react-native';

// React Native Web's Alert.alert is a no-op, including button callbacks.
export function showMessage(title: string, message: string) {
  if (Platform.OS === 'web') window.alert(title + '\n' + message);
  else Alert.alert(title, message);
}

export function confirmAction(title: string, message: string, action: AlertButton, cancelText = '取消') {
  if (Platform.OS === 'web') {
    if (window.confirm(title + '\n' + message)) action.onPress?.();
  } else {
    Alert.alert(title, message, [{ text: cancelText, style: 'cancel' }, action]);
  }
}
