-- =====================================================================
--  SÉRIES DE CORTESIA — comandos para o SQL Editor do Supabase
--  (Dashboard > SQL Editor > New query > cole UM bloco > Run)
--
--  1ª vez: rode antes o arquivo migrations/20261229_series_cortesia.sql inteiro
--  (ou "db push"). Depois use os blocos abaixo, trocando os valores entre aspas.
--
--  Categorias: socio | tester | influenciador | youtuber | outro
--  Prazo: 5º parâmetro p_meses (vazio = sem vencimento; 3 = atualizações por 3 meses)
-- =====================================================================


-- ---------------------------------------------------------------- A) série para uma CONTA do site
-- A pessoa cria a conta em pes2027.online/entrar e confirma o e-mail. Depois:
-- a série e o botão do launcher aparecem na área do cliente dela.
select * from public.gerar_serie_cortesia(
  'youtuber',                    -- categoria
  'email.da.pessoa@gmail.com',   -- e-mail da conta no site
  'Canal Fulano - parceria jan/2027'  -- observação (para você lembrar quem é)
);


-- ---------------------------------------------------------------- B) séries AVULSAS (sem conta), para mandar por mensagem
-- O launcher ativa só com a série. Troque o 5 pela quantidade (máx. 100).
select * from public.gerar_serie_cortesia(
  'tester',
  null,                          -- sem e-mail = avulsa
  'Testers do BETA - lote 1',
  5,                             -- quantidade
  3                              -- meses de atualizações (null = sem vencimento)
);


-- ---------------------------------------------------------------- C) ligar uma série avulsa a uma conta (depois que a pessoa criou conta)
select public.vincular_serie('XXXXX-XXXXX-XXXXX-XXXXX-XXXXX', 'email.da.pessoa@gmail.com');


-- ---------------------------------------------------------------- D) listar todas as cortesias
select l.serial, l.categoria, l.observacao, u.email, l.status,
       l.ativada, l.ativada_em, l.ultimo_uso, l.criado_em
  from public.licencas l
  left join auth.users u on u.id = l.user_id
 where l.origem = 'cortesia'
 order by l.criado_em desc;

-- resumo por categoria
select categoria, count(*) as series, count(*) filter (where ativada) as ativadas,
       count(*) filter (where status = 'revogada') as revogadas
  from public.licencas where origem = 'cortesia'
 group by categoria order by categoria;


-- ---------------------------------------------------------------- E) manutenção (vale para QUALQUER série, paga ou cortesia)
select public.revogar_serie('XXXXX-XXXXX-XXXXX-XXXXX-XXXXX');    -- bloqueia (o launcher recusa)
select public.reativar_serie('XXXXX-XXXXX-XXXXX-XXXXX-XXXXX');   -- desbloqueia
select public.liberar_pc_serie('XXXXX-XXXXX-XXXXX-XXXXX-XXXXX'); -- troca de PC: o próximo PC que usar fica com ela


-- ---------------------------------------------------------------- F) planos (vale para QUALQUER série)
-- até quando cada série recebe atualizações
select l.serial, u.email, l.origem, l.plano, l.acesso_ate,
       case when l.acesso_ate is null then 'sem vencimento' when l.acesso_ate > now() then 'em dia' else 'vencido' end as situacao
  from public.licencas l left join auth.users u on u.id = l.user_id
 where l.status = 'ativa' order by l.acesso_ate nulls first;

select public.estender_acesso('XXXXX-XXXXX-XXXXX-XXXXX-XXXXX', 1);   -- +1 mês de atualizações (use -1 para tirar)

-- preços (o site mostra os mesmos valores em src/data/planos.ts: mude nos dois)
select * from public.planos order by ordem;
-- update public.planos set valor_centavos = 2990 where id = 'mensal';
-- update public.planos set ativo = false where id = 'prevenda';   -- encerra a pré-venda antes de 10/01
