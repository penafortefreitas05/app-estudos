-- v289 (15/12/2026): a sincronia passa a levar as missões feitas do Laboratório e de bolso (chave 'missoes',
-- item = 'fonte|missão|dia'), para as metas da semana contarem o que foi feito em qualquer aparelho.
alter table public.estado_estudo drop constraint estado_estudo_chave_check;
alter table public.estado_estudo add constraint estado_estudo_chave_check
  check (chave = any (array['cartoes','causas','lab_itens','provas','estudados','metas','missoes']));
