import type { AnchorHTMLAttributes, MouseEvent } from 'react';
import { navigate } from '../router';
import { cx } from './cx';
import styles from './Link.module.css';

interface Props extends AnchorHTMLAttributes<HTMLAnchorElement> {
  href: string;
  /** 'inherit' keeps the surrounding text style (e.g. tiles); 'nav' and 'muted' are the navbar/breadcrumb styles. */
  tone?: 'inherit' | 'nav' | 'muted';
}

/** In-app link: real <a href> (so open-in-new-tab works), navigates without a page reload. */
export function Link({ href, tone = 'inherit', className, onClick, ...rest }: Props) {
  function handleClick(e: MouseEvent<HTMLAnchorElement>) {
    onClick?.(e);
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    navigate(href);
  }
  return <a href={href} className={cx(styles.link, styles[tone], className)} onClick={handleClick} {...rest} />;
}
