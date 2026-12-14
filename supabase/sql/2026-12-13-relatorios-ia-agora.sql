-- v283 (13/12/2026): a tabela relatorios_ia passa a guardar também as explicações do "Agora" (tipo 'agora').
-- texto = JSON { ordem: [ids], texto } (até 700 caracteres de texto). Limite próprio na função (LIMITE_AGORA, 8 por dia),
-- separado das 6 leituras dos Relatórios.
alter table public.relatorios_ia drop constraint relatorios_ia_tipo_check;
alter table public.relatorios_ia add constraint relatorios_ia_tipo_check check (tipo = any (array['dia'::text, 'semana'::text, 'mes'::text, 'agora'::text]));
