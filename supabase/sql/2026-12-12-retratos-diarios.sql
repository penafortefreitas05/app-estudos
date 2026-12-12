-- Retrato diário (IA analista, fatia 1) — 12/12/2026
-- Uma linha por conta, por dia e por aparelho (celular e computador no mesmo dia somam, um não apaga o outro).
-- `dados` é o retrato de js/retrato.js: contagens do dia, atributos, tipo do dia. Nunca gabarito.
-- Testado numa transação desfeita: o dono lê e atualiza o próprio retrato; outra conta não vê nem grava.
create table if not exists public.retratos_diarios (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  dia date not null,
  aparelho text not null check (aparelho ~ '^[a-z0-9]{8,32}$'),
  dados jsonb not null check (pg_column_size(dados) < 32768),
  atualizado_em timestamptz not null default now(),
  primary key (user_id, dia, aparelho)
);
alter table public.retratos_diarios enable row level security;
revoke all on public.retratos_diarios from anon;
grant select, insert, update on public.retratos_diarios to authenticated;
create policy retratos_ler on public.retratos_diarios for select to authenticated
  using (user_id = (select auth.uid()));
create policy retratos_criar on public.retratos_diarios for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy retratos_atualizar on public.retratos_diarios for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
