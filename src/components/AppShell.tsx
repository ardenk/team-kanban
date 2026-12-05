import { Suspense, lazy, useState, type ReactNode } from 'react';
import * as api from '../api';
import { useTeam } from '../team';
import AppHeader from './AppHeader';
const TeamModal = lazy(() => import('./TeamModal'));
const ProfileModal = lazy(() => import('./ProfileModal'));
import styles from './AppShell.module.css';

/** Signed-in layout: top navbar + page content, plus the account popups (Team, Profile). */
export default function AppShell({ onSignOut, children }: { onSignOut: () => void; children: ReactNode }) {
  const { email, me, members, reloadMembers } = useTeam();
  const [modal, setModal] = useState<'team' | 'profile' | null>(null);

  return (
    <div className={styles.app}>
      <AppHeader
        me={me}
        onEditProfile={() => setModal('profile')}
        onOpenTeam={() => setModal('team')}
        onSignOut={onSignOut}
      />
      <main className={styles.main}>{children}</main>

      <Suspense fallback={null}>

      {modal === 'profile' && (
        <ProfileModal
          email={email}
          currentName={me.displayName ?? ''}
          onSave={async (name) => {
            await api.updateMyName(email, name);
            await reloadMembers();
          }}
          onClose={() => setModal(null)}
        />
      )}
      {modal === 'team' && (
        <TeamModal
          members={members}
          currentEmail={email}
          onOpen={reloadMembers}
          onInvite={async (inviteEmail, name) => {
            await api.inviteMember(inviteEmail, name);
            await reloadMembers();
          }}
          onClose={() => setModal(null)}
        />
      )}
      </Suspense>
    </div>
  );
}
