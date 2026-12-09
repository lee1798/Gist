import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

export type IconName = 'book' | 'cards' | 'scan' | 'user' | 'search' | 'plus' | 'bookmark' | 'back' | 'close' | 'list' | 'note' | 'check' | 'chevron' | 'share' | 'copy' | 'translate' | 'edit' | 'info' | 'shelf' | 'trash' | 'camera';

type Props = { name: IconName; size?: number; color: string };

export function Icon({ name, size = 22, color }: Props) {
  const p = {
    stroke: color,
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    fill: 'none',
  };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden importantForAccessibility="no">
      {name === 'book' && (
        <>
          <Path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z" {...p} />
          <Path d="M4 21V5" {...p} />
        </>
      )}
      {name === 'cards' && (
        <>
          <Rect x={3} y={6} width={18} height={12} rx={2} {...p} />
          <Path d="M7 3h10" {...p} />
        </>
      )}
      {name === 'scan' && (
        <Path
          d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M4 12h16"
          {...p}
        />
      )}
      {name === 'user' && (
        <>
          <Circle cx={12} cy={8} r={4} {...p} />
          <Path d="M4 21c0-4 4-6 8-6s8 2 8 6" {...p} />
        </>
      )}
      {name === 'search' && (
        <>
          <Circle cx={11} cy={11} r={7} {...p} />
          <Path d="M20 20l-4-4" {...p} />
        </>
      )}
      {name === 'plus' && <Path d="M12 5v14M5 12h14" {...p} />}
      {name === 'bookmark' && <Path d="M6 3h12v18l-6-4-6 4z" {...p} />}
      {name === 'back' && <Path d="M15 5l-7 7 7 7" {...p} />}
      {name === 'close' && <Path d="M6 6l12 12M18 6L6 18" {...p} />}
      {name === 'list' && <Path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" {...p} />}
      {name === 'note' && (
        <>
          <Path d="M5 4h14v12l-4 4H5z" {...p} />
          <Path d="M15 20v-4h4" {...p} />
        </>
      )}
      {name === 'check' && <Path d="M5 12l5 5 9-10" {...p} />}
      {name === 'chevron' && <Path d="M9 5l7 7-7 7" {...p} />}
      {name === 'share' && (
        <>
          <Circle cx={6} cy={12} r={2.5} {...p} />
          <Circle cx={18} cy={6} r={2.5} {...p} />
          <Circle cx={18} cy={18} r={2.5} {...p} />
          <Path d="M8.2 10.8l7.6-3.6M8.2 13.2l7.6 3.6" {...p} />
        </>
      )}
      {name === 'copy' && (
        <>
          <Rect x={8} y={8} width={12} height={12} rx={2} {...p} />
          <Path d="M4 16V6a2 2 0 0 1 2-2h10" {...p} />
        </>
      )}
      {name === 'translate' && <Path d="M4 5h9M8.5 3v2M6 5c0 4 3 7 6 8M12 5c-1 4-4 7-7 8M13 21l4-10 4 10M14.5 18h5" {...p} />}
      {name === 'edit' && <Path d="M4 20h4L19 9l-4-4L4 16z" {...p} />}
      {name === 'info' && (
        <>
          <Circle cx={12} cy={12} r={9} {...p} />
          <Path d="M12 11v5M12 8h.01" {...p} />
        </>
      )}
      {name === 'shelf' && <Path d="M3 20h18M5 20V8h4v12M11 20V4h4v16M17 20V10h2v10" {...p} />}
      {name === 'trash' && <Path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" {...p} />}
      {name === 'camera' && (
        <>
          <Path d="M4 8h3l2-3h6l2 3h3v11H4z" {...p} />
          <Circle cx={12} cy={13} r={3.5} {...p} />
        </>
      )}
    </Svg>
  );
}
