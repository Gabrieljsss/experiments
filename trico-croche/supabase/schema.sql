-- =====================================================================
-- Tricô & Crochê: estrutura do banco de dados (projeto fwbzoqesfpdqihfhhhhn)
--
-- Como usar: Supabase → SQL Editor → New query → colar este arquivo
-- inteiro → Run. Pode ser executado mais de uma vez sem perder dados.
-- =====================================================================

-- ---------- Modelos (receitas) ----------
-- Um modelo = uma linha. O documento completo (fio, ponto, amostras, medidas,
-- molde, seções e regras) fica em `documento`, no formato ModeloReceita do app
-- (src/core/modelo.ts). As colunas ao lado servem para listar sem abrir o JSON.
create table if not exists public.trico_modelos (
  id             uuid primary key,
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nome           text not null,
  tecnica        text not null check (tecnica in ('trico', 'croche')),
  molde          text not null,
  schema_version integer not null,
  documento      jsonb not null,
  criado_em      timestamptz not null default now(),
  atualizado_em  timestamptz not null,
  -- Exclusão "lógica": a linha fica, marcada, para os outros aparelhos saberem que foi apagada.
  excluido_em    timestamptz,
  constraint trico_modelos_tamanho check (pg_column_size(documento) < 1000000)
);
create index if not exists trico_modelos_dono_idx on public.trico_modelos (user_id, atualizado_em desc);

-- ---------- Regras de acesso ----------
-- Cada pessoa logada vê e altera só os próprios modelos. A chave pública sozinha
-- (sem login) não lê nem grava nada.
alter table public.trico_modelos enable row level security;

drop policy if exists "ler os meus" on public.trico_modelos;
drop policy if exists "criar os meus" on public.trico_modelos;
drop policy if exists "alterar os meus" on public.trico_modelos;
drop policy if exists "apagar os meus" on public.trico_modelos;
create policy "ler os meus" on public.trico_modelos
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "criar os meus" on public.trico_modelos
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "alterar os meus" on public.trico_modelos
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "apagar os meus" on public.trico_modelos
  for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.trico_modelos from anon;
grant select, insert, update, delete on public.trico_modelos to authenticated;

-- ---------- Salvar com "a última edição vence" ----------
-- O app chama esta função em vez de gravar direto: ela só substitui a versão do
-- banco se a que chega for mais nova. Assim, um aparelho que ficou offline com
-- uma versão antiga não apaga a edição feita depois em outro aparelho.
-- Roda com as permissões de quem chama (security invoker), então as regras acima valem.
create or replace function public.trico_salvar(
  p_id uuid,
  p_documento jsonb,
  p_atualizado_em timestamptz,
  p_excluido boolean default false
) returns boolean
language plpgsql security invoker set search_path = public as $$
declare linhas integer;
begin
  if auth.uid() is null then
    raise exception 'Faça login para salvar' using errcode = '28000';
  end if;
  insert into trico_modelos as m (id, user_id, nome, tecnica, molde, schema_version, documento, atualizado_em, excluido_em)
  values (
    p_id,
    auth.uid(),
    coalesce(nullif(p_documento ->> 'nome', ''), 'Modelo sem nome'),
    p_documento ->> 'tecnica',
    p_documento #>> '{molde,tipo}',
    (p_documento ->> 'schemaVersion')::integer,
    p_documento,
    p_atualizado_em,
    case when p_excluido then now() end
  )
  on conflict (id) do update set
    nome           = excluded.nome,
    tecnica        = excluded.tecnica,
    molde          = excluded.molde,
    schema_version = excluded.schema_version,
    documento      = excluded.documento,
    atualizado_em  = excluded.atualizado_em,
    excluido_em    = excluded.excluido_em
  where m.atualizado_em < excluded.atualizado_em
    and m.user_id = auth.uid();
  get diagnostics linhas = row_count;
  return linhas > 0;
end $$;

revoke execute on function public.trico_salvar(uuid, jsonb, timestamptz, boolean) from public, anon;
grant execute on function public.trico_salvar(uuid, jsonb, timestamptz, boolean) to authenticated;
