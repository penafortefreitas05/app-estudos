-- v288 (15/12/2026): a sincronia passa a levar as metas da semana (chave 'metas', item = segunda da semana).
alter table public.estado_estudo drop constraint estado_estudo_chave_check;
alter table public.estado_estudo add constraint estado_estudo_chave_check
  check (chave = any (array['cartoes','causas','lab_itens','provas','estudados','metas']));
