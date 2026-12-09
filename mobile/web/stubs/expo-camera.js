import React from 'react';
import { View } from 'react-native';

let granted = false;
const listeners = new Set();

export function useCameraPermissions() {
  const [, force] = React.useReducer((x) => x + 1, 0);
  React.useEffect(() => {
    listeners.add(force);
    return () => listeners.delete(force);
  }, []);
  const request = async () => {
    granted = true;
    listeners.forEach((f) => f());
    return { granted: true };
  };
  return [{ granted, canAskAgain: true }, request];
}

export const CameraView = React.forwardRef((props, ref) => {
  React.useImperativeHandle(ref, () => ({ takePictureAsync: async () => ({ uri: window.__scanBlank ? 'blank.jpg' : 'page.jpg' }) }));
  return <View style={[{ backgroundColor: '#2B1E31' }, props.style]} />;
});
