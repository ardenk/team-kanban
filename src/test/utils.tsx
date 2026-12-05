import type { ReactElement } from 'react';
import { render } from '@testing-library/react';
import { AnnouncerProvider } from '../ui';
import { TeamProvider } from '../team';

/** Renders into a `#root` element, like index.html, so Modal's "make the app inert" behaviour is exercised. */
export function renderInRoot(ui: ReactElement) {
  const root = document.createElement('div');
  root.id = 'root';
  document.body.appendChild(root);
  return render(ui, { container: root });
}

/** The signed-in app context: screen-reader announcements and the team list. */
export function renderAsMember(ui: ReactElement, email = 'me@example.com') {
  return renderInRoot(
    <AnnouncerProvider>
      <TeamProvider email={email}>{ui}</TeamProvider>
    </AnnouncerProvider>,
  );
}
