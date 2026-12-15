-- v284 (14/12/2026): estado de estudo na nuvem (js/sincronia.js).
-- Uma linha por item: memória de cada cartão, causa dos erros de cada questão, item de prova do Laboratório
-- e prova do mês. dados null = apagado. em = quando o item mudou no aparelho (ms); a nuvem fica com o mais novo.
create table if not exists public.estado_estudo (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  chave text not null check (chave in ('cartoes', 'causas', 'lab_itens', 'provas')),
  item text not null check (char_length(item) between 1 and 80),
  dados jsonb check (dados is null or pg_column_size(dados) <= 4096),
  em bigint not null check (em >= 0),
  atualizado_em timestamptz not null default now(),
  primary key (user_id, chave, item)
);
create index if not exists estado_estudo_user_atualizado on public.estado_estudo (user_id, atualizado_em);

alter table public.estado_estudo enable row level security;
revoke all on public.estado_estudo from anon;
revoke insert, update, delete on public.estado_estudo from authenticated;
grant select on public.estado_estudo to authenticated;
drop policy if exists estado_estudo_ler_o_seu on public.estado_estudo;
create policy estado_estudo_ler_o_seu on public.estado_estudo for select to authenticated using (user_id = auth.uid());

-- Grava em lote (até 500), só para o próprio usuário, e só se o em for igual ou mais novo que o da nuvem.
create or replace function public.sincronizar_estado(p_itens jsonb)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  u uuid := auth.uid();
  n integer;
begin
  if u is null then raise exception 'sem login' using errcode = '42501'; end if;
  if jsonb_typeof(p_itens) <> 'array' or jsonb_array_length(p_itens) > 500 then
    raise exception 'lote inválido' using errcode = '22023';
  end if;
  insert into public.estado_estudo as e (user_id, chave, item, dados, em, atualizado_em)
  select u, x->>'chave', x->>'item', case when jsonb_typeof(x->'dados') = 'null' or x->'dados' is null then null else x->'dados' end,
         greatest(0, coalesce((x->>'em')::bigint, 0)), now()
  from jsonb_array_elements(p_itens) x
  on conflict (user_id, chave, item) do update
    set dados = excluded.dados, em = excluded.em, atualizado_em = now()
    where e.em <= excluded.em;
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.sincronizar_estado(jsonb) from public, anon;
grant execute on function public.sincronizar_estado(jsonb) to authenticated;
