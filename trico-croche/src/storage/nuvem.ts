/**
 * Acesso ao Supabase: login por e-mail e senha e leitura/gravação dos modelos.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { nuvemConfigurada, SUPABASE_KEY, SUPABASE_URL } from '../config.ts';
import type { Pendencia, Remota } from './mesclagem.ts';
import { migrar } from './repositorio.ts';

export const supabase: SupabaseClient | undefined = nuvemConfigurada
  ? createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'trico-croche-auth' } })
  : undefined;

function cliente(): SupabaseClient {
  if (!supabase) throw new Error('Supabase não configurado');
  return supabase;
}

/** Mensagens do Supabase em português. */
export function traduzirErro(e: unknown): string {
  const msg = e instanceof Error ? e.message : typeof e === 'object' && e && 'message' in e ? String((e as { message: unknown }).message) : String(e);
  if (/invalid login credentials/i.test(msg)) return 'E-mail ou senha incorretos.';
  if (/email not confirmed/i.test(msg)) return 'E-mail ainda não confirmado. Peça para confirmar a conta no painel do Supabase.';
  if (/failed to fetch|network|load failed/i.test(msg)) return 'Sem conexão com o servidor. Tente de novo quando estiver online.';
  if (/rate limit|too many/i.test(msg)) return 'Muitas tentativas. Espere alguns minutos.';
  if (/jwt|not authenticated|faça login/i.test(msg)) return 'Sua sessão expirou. Entre de novo.';
  return msg;
}

export async function entrar(email: string, senha: string) {
  const { error } = await cliente().auth.signInWithPassword({ email: email.trim(), password: senha });
  if (error) throw new Error(traduzirErro(error));
}

export async function sair() {
  await cliente().auth.signOut();
}

interface Linha { id: string; documento: unknown; atualizado_em: string; excluido_em: string | null }

/** Todos os modelos da conta (inclusive os marcados como excluídos). */
export async function baixar(): Promise<Remota[]> {
  const { data, error } = await cliente()
    .from('trico_modelos')
    .select('id, documento, atualizado_em, excluido_em');
  if (error) throw error;
  return (data as Linha[]).map((l) => ({
    id: l.id,
    documento: migrar(l.documento),
    atualizadoEm: l.atualizado_em,
    excluidoEm: l.excluido_em,
  }));
}

/** Envia uma alteração. O servidor só aplica se for mais nova que a dele. */
export async function enviar(p: Pendencia): Promise<boolean> {
  const { data, error } = await cliente().rpc('trico_salvar', {
    p_id: p.id,
    p_documento: p.documento,
    p_atualizado_em: p.atualizadoEm,
    p_excluido: p.tipo === 'excluir',
  });
  if (error) throw error;
  return data === true;
}
