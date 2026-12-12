-- Leituras da IA nos Relatórios (IA analista, fatia 3, 12/2026)
-- Quem grava é só a função analista-ia (chave de serviço). O aluno só lê as próprias.
create table if not exists public.relatorios_ia (
    id bigserial primary key,
    user_id uuid not null references auth.users(id) on delete cascade,
    tipo text not null check (tipo in ('dia', 'semana', 'mes')),
    de date not null,
    assinatura text not null check (char_length(assinatura) between 16 and 64),
    texto text not null check (char_length(texto) <= 4000),
    modelo text check (char_length(modelo) <= 60),
    criado_em timestamptz not null default now()
);
create index if not exists relatorios_ia_busca on public.relatorios_ia (user_id, tipo, de, criado_em desc);

alter table public.relatorios_ia enable row level security;
revoke all on public.relatorios_ia from anon;
revoke insert, update, delete on public.relatorios_ia from authenticated;
grant select on public.relatorios_ia to authenticated;
drop policy if exists relatorios_ia_ler on public.relatorios_ia;
create policy relatorios_ia_ler on public.relatorios_ia for select to authenticated using (user_id = auth.uid());
