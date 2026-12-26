import React from 'react';

export interface IconProps {
  size?: number;
  color?: string;
  className?: string;
}

const strokeProps = (size: number, color: string) => ({
  width: size,
  height: size,
  viewBox: '0 0 16 16',
  fill: 'none',
  stroke: color,
  strokeWidth: 1.5,
  strokeLinecap: 'square' as const,
  strokeLinejoin: 'miter' as const,
  'aria-hidden': true as const,
});

/** Split Dual-Bay Monolith Brand Mark */
export const AuxBayLogoMark: React.FC<{ size?: number }> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <rect x="0.5" y="0.5" width="15" height="15" rx="2" fill="#121316" stroke="#2A2E38" strokeWidth="1" />
    <rect x="2" y="2" width="7" height="12" fill="#050607" />
    <polyline points="3,9.5 4.6,9.5 5.6,5.5 7,8.8 8.2,7" stroke="#EFECE6" strokeWidth="1.1" strokeLinejoin="miter" />
    <rect x="10" y="2" width="4" height="12" fill="var(--accent)" />
  </svg>
);

/* ---- Solid Braun / Stereo Deck Media Transport Symbology ---- */
export const IconPlay: React.FC<IconProps> = ({ size = 14, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill={color} aria-hidden="true">
    <polygon points="4,2.5 13.5,8 4,13.5" />
  </svg>
);

export const IconPause: React.FC<IconProps> = ({ size = 14, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill={color} aria-hidden="true">
    <rect x="3.5" y="2.5" width="3.2" height="11" />
    <rect x="9.3" y="2.5" width="3.2" height="11" />
  </svg>
);

export const IconPrev: React.FC<IconProps> = ({ size = 14, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill={color} aria-hidden="true">
    <rect x="2.5" y="3" width="2" height="10" />
    <polygon points="13.5,3 5.5,8 13.5,13" />
  </svg>
);

export const IconNext: React.FC<IconProps> = ({ size = 14, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill={color} aria-hidden="true">
    <polygon points="2.5,3 10.5,8 2.5,13" />
    <rect x="11.5" y="3" width="2" height="10" />
  </svg>
);

/* ---- Square-Cap 1.5px Industrial Hardware Control Icons ---- */
export const IconVolume: React.FC<IconProps> = ({ size = 14, color = 'currentColor' }) => (
  <svg {...strokeProps(size, color)}>
    <polygon points="2.5,6 5.5,6 9,3 9,13 5.5,10 2.5,10" fill={color} stroke="none" />
    <path d="M 11.2,5.5 L 12.6,6.8 L 12.6,9.2 L 11.2,10.5" />
  </svg>
);

export const IconVolumeMute: React.FC<IconProps> = ({ size = 14, color = 'currentColor' }) => (
  <svg {...strokeProps(size, color)}>
    <polygon points="2.5,6 5.5,6 9,3 9,13 5.5,10 2.5,10" fill={color} stroke="none" />
    <path d="M 11,6 L 14,10 M 14,6 L 11,10" />
  </svg>
);

export const IconSync: React.FC<IconProps> = ({ size = 13, color = 'currentColor' }) => (
  <svg {...strokeProps(size, color)}>
    <path d="M 13,4.5 H 3.5 L 5.8,2.2" />
    <path d="M 3,11.5 H 12.5 L 10.2,13.8" />
  </svg>
);

export const IconReset: React.FC<IconProps> = ({ size = 14, color = 'currentColor' }) => (
  <svg {...strokeProps(size, color)}>
    <path d="M 3.5,8 V 3.5 H 12.5 V 12.5 H 5.5" />
    <path d="M 3.5,3.5 L 1.8,5.8" />
  </svg>
);

export const IconPlus: React.FC<IconProps> = ({ size = 14, color = 'currentColor' }) => (
  <svg {...strokeProps(size, color)}>
    <path d="M 8,3 V 13 M 3,8 H 13" />
  </svg>
);

export const IconClose: React.FC<IconProps> = ({ size = 13, color = 'currentColor' }) => (
  <svg {...strokeProps(size, color)}>
    <path d="M 3.5,3.5 L 12.5,12.5 M 12.5,3.5 L 3.5,12.5" />
  </svg>
);

export const IconCheck: React.FC<IconProps> = ({ size = 12, color = 'currentColor' }) => (
  <svg {...strokeProps(size, color)}>
    <polyline points="2.5,8.5 6.2,12 13.5,4" />
  </svg>
);

export const IconTrash: React.FC<IconProps> = ({ size = 13, color = 'currentColor' }) => (
  <svg {...strokeProps(size, color)}>
    <path d="M 2.5,4 H 13.5 M 6,2.2 H 10 M 4,4 V 13.5 H 12 V 4 M 6.8,6.5 V 11 M 9.2,6.5 V 11" />
  </svg>
);

export const IconCopy: React.FC<IconProps> = ({ size = 12, color = 'currentColor' }) => (
  <svg {...strokeProps(size, color)}>
    <rect x="5" y="5" width="8.5" height="8.5" />
    <path d="M 3,11 V 2.5 H 11" />
  </svg>
);

export const IconSearch: React.FC<IconProps> = ({ size = 13, color = 'currentColor' }) => (
  <svg {...strokeProps(size, color)}>
    <rect x="2.5" y="2.5" width="8" height="8" rx="4" />
    <path d="M 9.8,9.8 L 13.5,13.5" />
  </svg>
);

export const IconChevronUp: React.FC<IconProps> = ({ size = 13, color = 'currentColor' }) => (
  <svg {...strokeProps(size, color)}>
    <polyline points="3.5,10 8,5.5 12.5,10" />
  </svg>
);

export const IconChevronDown: React.FC<IconProps> = ({ size = 13, color = 'currentColor' }) => (
  <svg {...strokeProps(size, color)}>
    <polyline points="3.5,6 8,10.5 12.5,6" />
  </svg>
);

export const IconChevronLeft: React.FC<IconProps> = ({ size = 13, color = 'currentColor' }) => (
  <svg {...strokeProps(size, color)}>
    <polyline points="10,3.5 5.5,8 10,12.5" />
  </svg>
);

export const IconChevronRight: React.FC<IconProps> = ({ size = 13, color = 'currentColor' }) => (
  <svg {...strokeProps(size, color)}>
    <polyline points="6,3.5 10.5,8 6,12.5" />
  </svg>
);

export const IconLock: React.FC<IconProps> = ({ size = 15, color = 'currentColor' }) => (
  <svg {...strokeProps(size, color)}>
    <rect x="3" y="7" width="10" height="6.5" />
    <path d="M 5.5,7 V 4.2 H 10.5 V 7" />
  </svg>
);

export const IconDisplay: React.FC<IconProps> = ({ size = 15, color = 'currentColor' }) => (
  <svg {...strokeProps(size, color)}>
    <rect x="2" y="2.5" width="12" height="8.5" />
    <path d="M 5.5,13.5 H 10.5 M 8,11 V 13.5" />
  </svg>
);

export const IconSleep: React.FC<IconProps> = ({ size = 15, color = 'currentColor' }) => (
  <svg {...strokeProps(size, color)}>
    <path d="M 11.5,10.5 A 5,5 0 1 1 6.5,2.5 A 4,4 0 0 0 11.5,10.5 Z" />
  </svg>
);

export const IconSliders: React.FC<IconProps> = ({ size = 15, color = 'currentColor' }) => (
  <svg {...strokeProps(size, color)}>
    <path d="M 4,2.5 V 13.5 M 8,2.5 V 13.5 M 12,2.5 V 13.5" />
    <rect x="2.5" y="5" width="3" height="2" fill={color} stroke="none" />
    <rect x="6.5" y="9" width="3" height="2" fill={color} stroke="none" />
    <rect x="10.5" y="4" width="3" height="2" fill={color} stroke="none" />
  </svg>
);

export const IconGlobe: React.FC<IconProps> = ({ size = 15, color = 'currentColor' }) => (
  <svg {...strokeProps(size, color)}>
    <rect x="2" y="2" width="12" height="12" />
    <path d="M 2,8 H 14 M 8,2 V 14" />
  </svg>
);

export const IconFolder: React.FC<IconProps> = ({ size = 15, color = 'currentColor' }) => (
  <svg {...strokeProps(size, color)}>
    <path d="M 2,3.5 H 6.5 L 8,5.5 H 14 V 12.5 H 2 Z" />
  </svg>
);

export const IconActivity: React.FC<IconProps> = ({ size = 15, color = 'currentColor' }) => (
  <svg {...strokeProps(size, color)}>
    <polyline points="1.5,8.5 4.5,8.5 6.5,3.5 9.5,12.5 11.5,8.5 14.5,8.5" />
  </svg>
);

export const IconFile: React.FC<IconProps> = ({ size = 15, color = 'currentColor' }) => (
  <svg {...strokeProps(size, color)}>
    <path d="M 3.5,2 H 10 L 12.5,4.5 V 14 H 3.5 Z" />
    <path d="M 6,8 H 10 M 6,10.8 H 9" />
  </svg>
);

export const IconSettings: React.FC<IconProps> = ({ size = 15, color = 'currentColor' }) => (
  <svg {...strokeProps(size, color)}>
    <path d="M 8,1.6 V 3.3 M 8,12.7 V 14.4 M 1.6,8 H 3.3 M 12.7,8 H 14.4 M 3.5,3.5 L 4.7,4.7 M 11.3,11.3 L 12.5,12.5 M 12.5,3.5 L 11.3,4.7 M 4.7,11.3 L 3.5,12.5" />
    <circle cx="8" cy="8" r="4" />
    <circle cx="8" cy="8" r="1.4" fill={color} stroke="none" />
  </svg>
);

export const IconPin: React.FC<IconProps> = ({ size = 13, color = 'currentColor' }) => (
  <svg {...strokeProps(size, color)}>
    <path d="M 5.5,2.5 H 10.5 L 10,6.8 L 12.5,9.2 H 3.5 L 6,6.8 Z M 8,9.2 V 14" />
  </svg>
);

export const IconDim: React.FC<IconProps> = ({ size = 13, color = 'currentColor' }) => (
  <svg {...strokeProps(size, color)}>
    <path d="M 12.2,10.6 A 5.2,5.2 0 1 1 6.8,2.6 A 4.2,4.2 0 0 0 12.2,10.6 Z" />
  </svg>
);

export const IconFullscreen: React.FC<IconProps> = ({ size = 13, color = 'currentColor' }) => (
  <svg {...strokeProps(size, color)}>
    <path d="M 2.5,6 V 2.5 H 6 M 10,2.5 H 13.5 V 6 M 13.5,10 V 13.5 H 10 M 6,13.5 H 2.5 V 10" />
  </svg>
);

export const IconFullscreenExit: React.FC<IconProps> = ({ size = 13, color = 'currentColor' }) => (
  <svg {...strokeProps(size, color)}>
    <path d="M 6,2.5 V 6 H 2.5 M 13.5,6 H 10 V 2.5 M 10,13.5 V 10 H 13.5 M 2.5,10 H 6 V 13.5" />
  </svg>
);

export const IconTerminal: React.FC<IconProps> = ({ size = 15, color = 'currentColor' }) => (
  <svg {...strokeProps(size, color)}>
    <rect x="2" y="2.5" width="12" height="11" />
    <polyline points="4.5,6 7,8 4.5,10" />
    <path d="M 8.5,10 H 11.5" />
  </svg>
);

export const IconApp: React.FC<IconProps> = ({ size = 15, color = 'currentColor' }) => (
  <svg {...strokeProps(size, color)}>
    <rect x="2" y="2.5" width="12" height="11" />
    <path d="M 2,5.5 H 14" />
  </svg>
);
