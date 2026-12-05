import { createPortal } from 'react-dom';
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';

const AnnounceContext = createContext<(message: string) => void>(() => {});

/** Returns a function that speaks a message to screen readers (polite live region). */
export function useAnnounce() {
  return useContext(AnnounceContext);
}

/** Hosts the visually hidden live region that useAnnounce() writes to. */
export function AnnouncerProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState('');
  const [flip, setFlip] = useState(false);

  const announce = useCallback((next: string) => {
    // Alternate a trailing nbsp so repeating the same message is still announced.
    setFlip((f) => !f);
    setMessage(next);
  }, []);

  return (
    <AnnounceContext.Provider value={announce}>
      {children}
      {/* On <body>, outside #root, so it still speaks while a modal has made the app inert. */}
      {createPortal(
        <div className="visually-hidden" role="status" aria-live="polite" aria-atomic="true">
          {message}
          {flip ? '\u00A0' : ''}
        </div>,
        document.body,
      )}
    </AnnounceContext.Provider>
  );
}
