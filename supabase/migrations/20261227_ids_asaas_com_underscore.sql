-- =====================================================================
--  Ids do ASAAS com "_" depois do prefixo (ex.: pay_0_5aqoptgmb62wa2)
--
--  O ASAAS passou a gerar ids no formato pay_<n>_<código>. A regra antiga
--  ^pay_[A-Za-z0-9]+$ recusava esses ids, então:
--    * o criar-cobranca não conseguia gravar asaas_payment_id no pedido;
--    * o asaas-webhook descartava o aviso ("sem pagamento");
--  e todo pagamento ficava pendente, sem série.
--  Aqui as regras passam a aceitar "_" (letras, números e "_", nada mais).
-- =====================================================================

alter table public.pedidos drop constraint if exists pedidos_asaas_payment_id_check;
alter table public.pedidos add constraint pedidos_asaas_payment_id_check
  check (asaas_payment_id is null or asaas_payment_id ~ '^pay_[A-Za-z0-9_]+$');

alter table public.clientes_asaas drop constraint if exists clientes_asaas_asaas_customer_id_check;
alter table public.clientes_asaas add constraint clientes_asaas_asaas_customer_id_check
  check (asaas_customer_id ~ '^cus_[A-Za-z0-9_]+$');
