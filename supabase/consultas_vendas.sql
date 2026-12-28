-- Consultas para o SQL Editor do Supabase (Dashboard > SQL Editor). Só leitura.

-- 1) Todas as vendas com e-mail, status do pedido e número de série
select u.email, p.status as pedido, p.forma, p.valor_centavos / 100.0 as valor, p.produto,
       p.criado_em, p.pago_em, p.asaas_payment_id,
       l.serial, l.status as licenca, l.ativada, l.ativada_em
  from public.pedidos p
  join auth.users u on u.id = p.user_id
  left join public.licencas l on l.pedido_id = p.id
 order by p.criado_em desc;

-- 2) Só as séries
select u.email, l.serial, l.status, l.ativada, l.criado_em
  from public.licencas l join auth.users u on u.id = l.user_id
 order by l.criado_em desc;

-- 3) Avisos que o ASAAS mandou (se estiver vazio, o webhook nunca chegou)
select * from public.webhook_eventos order by recebido_em desc limit 50;
