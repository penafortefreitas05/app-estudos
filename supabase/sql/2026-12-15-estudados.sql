-- v287 (15/12/2026): a sincronia passa a levar a limpeza da revisão (assuntos estudados).
-- Só a regra da tabela muda; a função sincronizar_estado já serve.
alter table public.estado_estudo drop constraint estado_estudo_chave_check;
alter table public.estado_estudo add constraint estado_estudo_chave_check
  check (chave = any (array['cartoes','causas','lab_itens','provas','estudados']));
