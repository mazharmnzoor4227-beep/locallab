import React from 'react';
import Svg, { Path, Circle, Rect, Line, Polyline } from 'react-native-svg';

export type KeylineIconName =
  | 'store'
  | 'chat'
  | 'image'
  | 'settings'
  | 'search'
  | 'download'
  | 'pause'
  | 'play'
  | 'trash'
  | 'check'
  | 'copy'
  | 'plus'
  | 'history'
  | 'mic'
  | 'mic-off'
  | 'phone'
  | 'phone-off'
  | 'arrow-left'
  | 'send'
  | 'stop'
  | 'paperclip'
  | 'camera'
  | 'chevron-down'
  | 'chevron-right'
  | 'chevron-up'
  | 'share'
  | 'save'
  | 'volume'
  | 'refresh'
  | 'warning'
  | 'eye'
  | 'code'
  | 'key'
  | 'cpu'
  | 'folder'
  | 'x'
  | 'sparkles';

interface Props {
  name: KeylineIconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
}

export const KeylineIcon: React.FC<Props> = ({
  name,
  size = 24,
  color = '#F5F5F7',
  strokeWidth = 1.75,
}) => {
  const common = {
    stroke: color,
    strokeWidth,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    fill: 'none',
  };

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === 'store' && (
        <>
          <Rect x="3" y="3" width="7.5" height="7.5" rx="2" {...common} />
          <Rect x="13.5" y="3" width="7.5" height="7.5" rx="2" {...common} />
          <Rect x="3" y="13.5" width="7.5" height="7.5" rx="2" {...common} />
          <Rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2" {...common} />
        </>
      )}
      {name === 'chat' && (
        <Path
          d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5c-1.5 0-2.9-.38-4.12-1.06L3 20.5l1.56-5.38A8.5 8.5 0 1 1 21 11.5Z"
          {...common}
        />
      )}
      {name === 'image' && (
        <>
          <Rect x="3" y="4" width="18" height="16" rx="3" {...common} />
          <Circle cx="8.5" cy="9.5" r="1.5" {...common} />
          <Path d="M21 15l-4.5-4.5L7 20" {...common} />
        </>
      )}
      {name === 'settings' && (
        <>
          <Line x1="4" y1="7" x2="20" y2="7" {...common} />
          <Line x1="4" y1="12" x2="20" y2="12" {...common} />
          <Line x1="4" y1="17" x2="20" y2="17" {...common} />
          <Circle cx="9" cy="7" r="2" fill="#0B0B0D" stroke={color} strokeWidth={strokeWidth} />
          <Circle cx="15" cy="12" r="2" fill="#0B0B0D" stroke={color} strokeWidth={strokeWidth} />
          <Circle cx="10" cy="17" r="2" fill="#0B0B0D" stroke={color} strokeWidth={strokeWidth} />
        </>
      )}
      {name === 'search' && (
        <>
          <Circle cx="11" cy="11" r="7" {...common} />
          <Line x1="20" y1="20" x2="16.1" y2="16.1" {...common} />
        </>
      )}
      {name === 'download' && (
        <>
          <Path d="M12 3v12" {...common} />
          <Polyline points="7 10 12 15 17 10" {...common} />
          <Path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" {...common} />
        </>
      )}
      {name === 'pause' && (
        <>
          <Line x1="9" y1="5" x2="9" y2="19" {...common} />
          <Line x1="15" y1="5" x2="15" y2="19" {...common} />
        </>
      )}
      {name === 'play' && (
        <Path d="M7 5.5v13l11-6.5-11-6.5Z" {...common} />
      )}
      {name === 'trash' && (
        <>
          <Path d="M4 6h16" {...common} />
          <Path d="M9 6V4h6v2" {...common} />
          <Path d="M6 6l1 14a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-14" {...common} />
        </>
      )}
      {name === 'check' && <Polyline points="5 12.5 9.5 17 19 7" {...common} />}
      {name === 'copy' && (
        <>
          <Rect x="9" y="9" width="11" height="11" rx="2" {...common} />
          <Path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" {...common} />
        </>
      )}
      {name === 'plus' && (
        <>
          <Line x1="12" y1="5" x2="12" y2="19" {...common} />
          <Line x1="5" y1="12" x2="19" y2="12" {...common} />
        </>
      )}
      {name === 'history' && (
        <>
          <Path d="M3 12a9 9 0 1 0 3-6.7L3 8" {...common} />
          <Polyline points="3 3 3 8 8 8" {...common} />
          <Polyline points="12 7 12 12 15 14" {...common} />
        </>
      )}
      {name === 'mic' && (
        <>
          <Rect x="9" y="3" width="6" height="11" rx="3" {...common} />
          <Path d="M5 11a7 7 0 0 0 14 0" {...common} />
          <Line x1="12" y1="18" x2="12" y2="21" {...common} />
        </>
      )}
      {name === 'mic-off' && (
        <>
          <Line x1="3" y1="3" x2="21" y2="21" {...common} />
          <Path d="M9 9v2a3 3 0 0 0 5.12 2.12M15 9.34V6a3 3 0 0 0-5.94-.6" {...common} />
          <Path d="M17 16.95A7 7 0 0 1 5 12v-1m14 0v1a7 7 0 0 1-.11 1.23" {...common} />
          <Line x1="12" y1="19" x2="12" y2="22" {...common} />
        </>
      )}
      {name === 'phone' && (
        <Path
          d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.79 19.79 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.58 2.81.7A2 2 0 0 1 22 16.92Z"
          {...common}
        />
      )}
      {name === 'phone-off' && (
        <>
          <Line x1="3" y1="3" x2="21" y2="21" {...common} />
          <Path
            d="M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.58 2.81.7A2 2 0 0 1 22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.42 19.42 0 0 1-3.33-2.67m-2.67-3.34a19.8 19.8 0 0 1-3.07-8.63A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91"
            {...common}
          />
        </>
      )}
      {name === 'arrow-left' && (
        <>
          <Line x1="19" y1="12" x2="5" y2="12" {...common} />
          <Polyline points="12 19 5 12 12 5" {...common} />
        </>
      )}
      {name === 'send' && (
        <>
          <Line x1="22" y1="2" x2="11" y2="13" {...common} />
          <Path d="M22 2l-7 20-4-9-9-4 20-7Z" {...common} />
        </>
      )}
      {name === 'stop' && <Rect x="6" y="6" width="12" height="12" rx="2" {...common} />}
      {name === 'paperclip' && (
        <Path
          d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"
          {...common}
        />
      )}
      {name === 'camera' && (
        <>
          <Path
            d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"
            {...common}
          />
          <Circle cx="12" cy="13" r="4" {...common} />
        </>
      )}
      {name === 'chevron-down' && <Polyline points="6 9 12 15 18 9" {...common} />}
      {name === 'chevron-up' && <Polyline points="18 15 12 9 6 15" {...common} />}
      {name === 'chevron-right' && <Polyline points="9 18 15 12 9 6" {...common} />}
      {name === 'share' && (
        <>
          <Circle cx="18" cy="5" r="2.5" {...common} />
          <Circle cx="6" cy="12" r="2.5" {...common} />
          <Circle cx="18" cy="19" r="2.5" {...common} />
          <Line x1="8.3" y1="10.8" x2="15.7" y2="6.2" {...common} />
          <Line x1="8.3" y1="13.2" x2="15.7" y2="17.8" {...common} />
        </>
      )}
      {name === 'save' && (
        <>
          <Path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" {...common} />
          <Polyline points="17 21 17 13 7 13 7 21" {...common} />
          <Polyline points="7 3 7 8 15 8" {...common} />
        </>
      )}
      {name === 'volume' && (
        <>
          <Path d="M11 5L6 9H2v6h4l5 4V5z" {...common} />
          <Path d="M15.54 8.46a5 5 0 0 1 0 7.07" {...common} />
          <Path d="M19.07 4.93a10 10 0 0 1 0 14.14" {...common} />
        </>
      )}
      {name === 'refresh' && (
        <>
          <Polyline points="23 4 23 10 17 10" {...common} />
          <Path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" {...common} />
        </>
      )}
      {name === 'warning' && (
        <>
          <Path
            d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"
            {...common}
          />
          <Line x1="12" y1="9" x2="12" y2="13" {...common} />
          <Line x1="12" y1="17" x2="12.01" y2="17" {...common} />
        </>
      )}
      {name === 'eye' && (
        <>
          <Path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z" {...common} />
          <Circle cx="12" cy="12" r="3" {...common} />
        </>
      )}
      {name === 'code' && (
        <>
          <Polyline points="16 18 22 12 16 6" {...common} />
          <Polyline points="8 6 2 12 8 18" {...common} />
        </>
      )}
      {name === 'key' && (
        <>
          <Circle cx="7.5" cy="15.5" r="4.5" {...common} />
          <Path d="M10.7 12.3L20 3" {...common} />
          <Path d="M17 6l3 3" {...common} />
          <Path d="M14.5 8.5l2.5 2.5" {...common} />
        </>
      )}
      {name === 'cpu' && (
        <>
          <Rect x="6" y="6" width="12" height="12" rx="2" {...common} />
          <Rect x="9.5" y="9.5" width="5" height="5" rx="1" {...common} />
          <Line x1="9" y1="2" x2="9" y2="6" {...common} />
          <Line x1="15" y1="2" x2="15" y2="6" {...common} />
          <Line x1="9" y1="18" x2="9" y2="22" {...common} />
          <Line x1="15" y1="18" x2="15" y2="22" {...common} />
          <Line x1="2" y1="9" x2="6" y2="9" {...common} />
          <Line x1="2" y1="15" x2="6" y2="15" {...common} />
          <Line x1="18" y1="9" x2="22" y2="9" {...common} />
          <Line x1="18" y1="15" x2="22" y2="15" {...common} />
        </>
      )}
      {name === 'folder' && (
        <Path
          d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"
          {...common}
        />
      )}
      {name === 'x' && (
        <>
          <Line x1="18" y1="6" x2="6" y2="18" {...common} />
          <Line x1="6" y1="6" x2="18" y2="18" {...common} />
        </>
      )}
      {name === 'sparkles' && (
        <Path
          d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3z"
          {...common}
        />
      )}
    </Svg>
  );
};
