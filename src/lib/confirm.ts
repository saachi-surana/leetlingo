import { Alert, Platform } from 'react-native';

type Question = { title: string; message: string; /** The button that goes ahead. */ action: string; cancel?: string };

/** Ask before something that cannot be undone. Alert does nothing on web, so the browser asks there. */
export function confirm({ title, message, action, cancel = 'Cancel' }: Question, onConfirm: () => void): void {
  if (Platform.OS === 'web') {
    if (window.confirm(`${title} ${message}`)) onConfirm();
    return;
  }
  Alert.alert(title, message, [
    { text: cancel, style: 'cancel' },
    { text: action, style: 'destructive', onPress: onConfirm },
  ]);
}
