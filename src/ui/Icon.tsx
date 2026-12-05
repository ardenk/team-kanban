import type { CSSProperties } from 'react';
import logo from '../assets/icons/logo.svg';
import logoSm from '../assets/icons/logo-sm.svg';
import plus from '../assets/icons/plus.svg';
import upload from '../assets/icons/upload.svg';
import close1 from '../assets/icons/close-1.svg';
import close2 from '../assets/icons/close-2.svg';
import styles from './Icon.module.css';

/**
 * Icons exported from Figma. Each is drawn as a CSS mask filled with currentColor,
 * so it takes the text color of its parent and follows the theme. `box` is the icon's
 * frame size in Figma; `layer` is the drawn vector's size inside that frame.
 */
const ICONS = {
  logo: { layers: [logo], box: 24, layer: 24 },
  'logo-sm': { layers: [logoSm], box: 20, layer: 20 },
  plus: { layers: [plus], box: 16, layer: 16 },
  upload: { layers: [upload], box: 24, layer: 24 },
  close: { layers: [close1, close2], box: 20, layer: 11.6667 },
} as const;

export type IconName = keyof typeof ICONS;

interface Props {
  name: IconName;
  /** Rendered size in px. Defaults to the icon's Figma frame size. */
  size?: number;
  /** Accessible name. Omit for decorative icons (most cases). */
  label?: string;
  className?: string;
}

export function Icon({ name, size, label, className }: Props) {
  const icon = ICONS[name];
  const px = size ?? icon.box;
  const images = icon.layers.map((src) => `url("${src}")`).join(', ');
  const layerSize = `${(icon.layer / icon.box) * 100}%`;
  const style: CSSProperties = {
    width: px,
    height: px,
    maskImage: images,
    WebkitMaskImage: images,
    maskSize: layerSize,
    WebkitMaskSize: layerSize,
  };
  return (
    <span
      className={[styles.icon, className].filter(Boolean).join(' ')}
      style={style}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    />
  );
}
