import { useQuery } from '@tanstack/react-query';
import type { Session } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import { requireSupabase, supabase } from '../../lib/supabase';

async function fetchAccount() {
  const client = requireSupabase();
  const [voter, admin] = await Promise.all([client.rpc('current_voter'), client.rpc('is_admin')]);
  if (voter.error) throw voter.error;
  if (admin.error) throw admin.error;
  return { voter: voter.data[0] ?? null, isAdmin: admin.data };
}

// Marca que a sessão anônima nasceu agora, pelo formulário de código.
let enteringWithCode = false;
const GUEST = { voter: null, isAdmin: false };

export function useAuth() {
  // undefined = ainda verificando a sessão
  const [session, setSession] = useState<Session | null | undefined>(supabase ? undefined : null);

  useEffect(() => {
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);

  const account = useQuery({
    queryKey: ['account', session?.user.id],
    queryFn: fetchAccount,
    enabled: Boolean(session),
    // Sem isto a tela voltaria a "carregando" e o formulário perderia o aviso de código errado.
    placeholderData: enteringWithCode ? GUEST : undefined,
  });

  return {
    /** Conta com e-mail e senha; quem entra com código usa uma sessão anônima. */
    isSignedIn: Boolean(session) && !session?.user.is_anonymous,
    userId: session?.user.id,
    voter: account.data?.voter ?? null,
    isAdmin: account.data?.isAdmin === true,
    isLoading: session === undefined || account.isLoading,
    error: account.error,
  };
}

export async function signInAdmin(email: string, password: string) {
  enteringWithCode = false;
  const { error } = await requireSupabase().auth.signInWithPassword({ email, password });
  if (error) throw error;
}

/** Cria uma sessão anônima (se preciso) e a vincula ao participante dono do código. */
export async function signInVoter(participantId: string, code: string) {
  const client = requireSupabase();
  const { data } = await client.auth.getSession();
  if (!data.session) {
    enteringWithCode = true;
    const { error } = await client.auth.signInAnonymously();
    if (error) throw error;
  }
  const { error } = await client.rpc('claim_code', {
    p_participant_id: participantId,
    // o botão "Copiar" do admin gera "Nome: CÓDIGO"; colado inteiro, vale só o que vem depois
    p_code: code.slice(code.lastIndexOf(':') + 1),
  });
  if (error) throw error;
}

/**
 * Vincula a conta de admin a um participante, sem digitar código: o banco só aceita
 * vínculo por código, então um novo é gerado (só o admin pode) e usado na hora.
 */
export async function linkAdminAsVoter(participantId: string) {
  const client = requireSupabase();
  const code = await client.rpc('generate_code', { p_participant_id: participantId });
  if (code.error) throw code.error;
  const { error } = await client.rpc('claim_code', { p_participant_id: participantId, p_code: code.data });
  if (error) throw error;
}

export function signOut() {
  enteringWithCode = false;
  return requireSupabase().auth.signOut();
}
