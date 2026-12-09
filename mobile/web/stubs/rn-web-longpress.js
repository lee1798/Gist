// Preview only: react-native-web's Text has no onLongPress, so emulate it with a 500 ms hold.
import React from 'react';
import { Text as RNWText } from 'react-native-web';
export * from 'react-native-web';

export const Text = React.forwardRef(function Text({ onLongPress, onPress, ...rest }, ref) {
  const el = React.useRef(null);
  const fired = React.useRef(false);
  const timer = React.useRef(null);
  const handlers = React.useRef({});
  handlers.current = { onLongPress };

  React.useImperativeHandle(ref, () => el.current);
  React.useEffect(() => {
    const node = el.current;
    if (!node || !onLongPress || !node.addEventListener) return undefined;
    const down = (e) => {
      fired.current = false;
      const pt = e.touches ? e.touches[0] : e;
      const pos = { pageX: pt.pageX, pageY: pt.pageY };
      timer.current = setTimeout(() => {
        fired.current = true;
        handlers.current.onLongPress({ nativeEvent: pos });
      }, 500);
    };
    const up = () => clearTimeout(timer.current);
    node.addEventListener('mousedown', down);
    node.addEventListener('touchstart', down, { passive: true });
    node.addEventListener('mouseup', up);
    node.addEventListener('touchend', up);
    node.addEventListener('mouseleave', up);
    return () => {
      node.removeEventListener('mousedown', down);
      node.removeEventListener('touchstart', down);
      node.removeEventListener('mouseup', up);
      node.removeEventListener('touchend', up);
      node.removeEventListener('mouseleave', up);
    };
  }, [!!onLongPress]);

  return (
    <RNWText
      ref={el}
      {...rest}
      onPress={
        onPress || onLongPress
          ? (e) => {
              if (fired.current) {
                fired.current = false;
                return;
              }
              if (onPress) onPress(e);
            }
          : undefined
      }
    />
  );
});
