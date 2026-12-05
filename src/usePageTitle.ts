import { useEffect } from 'react';

/** Sets document.title while the calling page is mounted. */
export function usePageTitle(title: string) {
  useEffect(() => {
    document.title = title;
  }, [title]);
}
