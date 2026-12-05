import { Suspense, lazy, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { isTeamMember } from './api';
import { Button, Stack, Text } from './ui';
import AuthLayout from './components/auth/AuthLayout';
import AuthScreen from './components/auth/AuthScreen';
import ResetPassword from './components/auth/ResetPassword';
import LandingPage from './pages/LandingPage';
import { TeamProvider } from './team';
import { useRoute, navigate, paths } from './router';
// The signed-in app loads on demand, so the sign-in screen doesn't pay for boards, cards and dialogs.
const AppShell = lazy(() => import('./components/AppShell'));
const BoardsPage = lazy(() => import('./pages/BoardsPage'));
const BoardPage = lazy(() => import('./pages/BoardPage'));

type Membership = 'checking' | 'member' | 'not-member' | 'error';

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [membership, setMembership] = useState<Membership>('checking');
  const [recovering, setRecovering] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      if (event === 'PASSWORD_RECOVERY') setRecovering(true);
      setSession(next);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const email = session?.user.email;

  useEffect(() => {
    if (!email) return;
    let cancelled = false;
    setMembership('checking');
    isTeamMember(email)
      .then((ok) => !cancelled && setMembership(ok ? 'member' : 'not-member'))
      .catch(() => !cancelled && setMembership('error'));
    return () => {
      cancelled = true;
    };
  }, [email]);

  const route = useRoute();
  const signOut = () => supabase.auth.signOut();

  // Unknown URLs go to the boards list; so do /signin and /signup once you're signed in.
  useEffect(() => {
    if (route.name === 'not-found' || (session && (route.name === 'signin' || route.name === 'signup'))) {
      navigate(paths.boards(), { replace: true });
    }
  }, [route.name, session]);

  if (recovering && session) return <ResetPassword onDone={() => setRecovering(false)} />;
  if (session === undefined) return <AuthLayout subtitle="Loading…" />;
  if (!session || !email) {
    // "/" is the public landing page. Everything else (sign-in, sign-up, a deep link to a board) goes to the form.
    if (route.name === 'boards') return <LandingPage />;
    return <AuthScreen initialView={route.name === 'signup' ? 'signup' : 'password'} />;
  }
  if (membership === 'checking') return <AuthLayout subtitle="Loading your board…" />;

  if (membership !== 'member') {
    return (
      <AuthLayout subtitle={membership === 'error' ? 'Something went wrong' : 'Not on the team yet'}>
        <Stack>
          <Text variant="body-sm" tone="muted">
            {membership === 'error'
              ? 'We couldn’t check your team membership. Try again in a moment.'
              : `You’re signed in as ${email}, but that email isn’t on the Flowboard team. Ask a teammate to add you from the Team menu.`}
          </Text>
          <Button variant="secondary" fullWidth onClick={signOut}>
            Sign out
          </Button>
        </Stack>
      </AuthLayout>
    );
  }

  return (
    <TeamProvider email={email}>
      <Suspense fallback={<AuthLayout subtitle="Loading your board…" />}>
        <AppShell onSignOut={signOut}>
          {route.name === 'board' ? <BoardPage key={route.id} boardId={route.id} /> : <BoardsPage />}
        </AppShell>
      </Suspense>
    </TeamProvider>
  );
}
