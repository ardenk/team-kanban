import type { AnchorHTMLAttributes, MouseEvent } from 'react';
import { navigate } from '../router';
import { cx } from './cx';
import styles from './Link.module.css';

interface Props extends AnchorHTMLAttributes<HTMLAnchorElement> {
  href: string;
  /** 'inherit' keeps the surrounding text style (e.g. tiles); 'nav' and 'muted' are the navbar/breadcrumb styles. */
  tone?: 'inherit' | 'nav' | 'muted';
}

/** Click handler for in-app anchors: plain left-clicks navigate without a reload; modified clicks keep the browser's behaviour. */
export function spaClick(href: string, onClick?: (e: MouseEvent<HTMLAnchorElement>) => void) {
  return (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    navigate(href);
  };
}

/** In-app link: real <a href> (so open-in-new-tab works), navigates without a page reload. */
export function Link({ href, tone = 'inherit', className, onClick, ...rest }: Props) {
  return <a href={href} className={cx(styles.link, styles[tone], className)} onClick={spaClick(href, onClick)} {...rest} />;
}
