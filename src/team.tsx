import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { supabase } from './supabase';
import * as api from './api';
import type { Member } from './types';

interface TeamValue {
  email: string;
  me: Member;
  members: Member[];
  reloadMembers: () => Promise<void>;
  findMember: (email: string | null) => Member | null;
}

const TeamContext = createContext<TeamValue | null>(null);

/** Team members for the signed-in user, kept live via Realtime. */
export function TeamProvider({ email, children }: { email: string; children: ReactNode }) {
  const [members, setMembers] = useState<Member[]>([]);

  const reloadMembers = useCallback(async () => {
    try {
      setMembers(await api.fetchMembers());
    } catch {
      // Non-fatal: names fall back to emails.
    }
  }, []);

  useEffect(() => {
    reloadMembers();
    const channel = supabase
      .channel('team_members')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'team_members' }, () => reloadMembers())
      .subscribe((status) => status === 'SUBSCRIBED' && reloadMembers());
    return () => {
      supabase.removeChannel(channel);
    };
  }, [reloadMembers]);

  const value = useMemo<TeamValue>(() => {
    const findMember = (e: string | null) =>
      e ? (members.find((m) => m.email === e) ?? { email: e, displayName: null }) : null;
    return { email, me: findMember(email)!, members, reloadMembers, findMember };
  }, [email, members, reloadMembers]);

  return <TeamContext.Provider value={value}>{children}</TeamContext.Provider>;
}

export function useTeam(): TeamValue {
  const v = useContext(TeamContext);
  if (!v) throw new Error('useTeam must be used inside <TeamProvider>');
  return v;
}
