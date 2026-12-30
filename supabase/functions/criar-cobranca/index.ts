// POST /functions/v1/criar-cobranca   (exige usuário logado: Authorization: Bearer <jwt>)
// Corpo: { plano, nome, cpfCnpj, forma: 'PIX' | 'CREDIT_CARD', cupom?, convite? }
//        { simular: true, plano, cupom?, convite? }  -> só calcula o preço (não cria nada no ASAAS)
// Cria (ou reaproveita) o cliente no ASAAS e uma cobrança avulsa do plano escolhido.
// - Sem licença: compra nova (gera a série). Com licença ativa: RENOVAÇÃO/UPGRADE da licença DA PRÓPRIA CONTA
//   (o id da licença sai do banco pelo usuário do token; o navegador nunca escolhe licença nem usuário).
// - Cupom e convite são validados AQUI; o desconto e quem indicou ficam gravados no pedido.
// - O VALOR e o PERÍODO vêm da tabela planos, nunca do navegador.
// - Nome e CPF vão direto para o ASAAS (exigidos para emitir a cobrança) e NÃO são gravados no nosso banco.
// - Pix e cartão são pagos na fatura hospedada do ASAAS: nenhum dado de cartão passa pelo site.
import { admin, asaas, corsDe, cpfCnpjValido, dataBR, falha, json, lerJson } from '../_shared/comum.ts'
import { calcularPreco } from '../_shared/preco.ts'
import { COLUNAS_PEDIDO, conferirNoAsaas, type Pedido } from '../_shared/pagamento.ts'

type Corpo = { plano?: unknown; nome?: unknown; cpfCnpj?: unknown; forma?: unknown; cupom?: unknown; convite?: unknown; simular?: unknown }
const MAX_ANTECIPADO_MESES = 24 // não deixa acumular mais de 2 anos pagos à frente
const FATURA_RE = /^https:\/\/([a-z0-9-]+\.)*asaas\.com\//

Deno.serve(async (req) => {
  const cors = corsDe(req)
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
  if (req.method !== 'POST') return falha('Método não permitido.', 405, cors)
  if (!cors['Access-Control-Allow-Origin']) return falha('Origem não permitida.', 403, cors)

  try {
    // ---------------------------------------------------------- quem está pedindo
    const jwt = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
    const { data: u, error: eu } = await admin().auth.getUser(jwt)
    if (eu || !u?.user) return falha('Faça login de novo.', 401, cors)
    const user = u.user
    if (!user.email_confirmed_at) return falha('Confirme seu e-mail antes de comprar.', 403, cors)

    // ---------------------------------------------------------- entrada
    const b = await lerJson<Corpo>(req)
    const db = admin()

    // ---------------------------------------------------------- licença da conta: decide se é compra nova ou renovação
    const { data: lics, error: el } = await db.from('licencas').select('id, acesso_ate').eq('user_id', user.id).eq('status', 'ativa')
      .order('criado_em', { ascending: false }).limit(1)
    if (el) throw el
    const lic = lics?.[0] as { id: string; acesso_ate: string | null } | undefined
    if (lic && lic.acesso_ate === null) return falha('Sua licença não tem vencimento: as atualizações já estão garantidas.', 409, cors)

    // ---------------------------------------------------------- preço (plano + cupom + convite), sempre calculado no servidor
    const preco = await calcularPreco(db, user.id, b?.plano, b?.cupom, b?.convite, !!lic)
    if ('erro' in preco) return falha(preco.erro, preco.status, cors)
    const base = lic?.acesso_ate && Date.parse(lic.acesso_ate) > Date.now() ? new Date(lic.acesso_ate) : new Date()
    const novoAcesso = new Date(base); novoAcesso.setMonth(novoAcesso.getMonth() + preco.plano.meses)
    if (lic && novoAcesso.getTime() > Date.now() + MAX_ANTECIPADO_MESES * 30.5 * 86_400_000) {
      return falha('Você já tem atualizações garantidas por bastante tempo. Renove mais perto do vencimento.', 409, cors)
    }
    if (b?.simular === true) {
      return json({ bruto: preco.bruto, desconto: preco.desconto, total: preco.total, percentual: preco.percentual,
        cupom: preco.cupom, convite: preco.convite, plano: preco.plano.id, meses: preco.plano.meses,
        renovacao: !!lic, acesso_ate: novoAcesso.toISOString() }, 200, cors)
    }

    const nome = typeof b?.nome === 'string' ? b.nome.trim().replace(/\s+/g, ' ') : ''
    const doc = typeof b?.cpfCnpj === 'string' ? b.cpfCnpj.replace(/\D/g, '') : ''
    const forma = b?.forma === 'CREDIT_CARD' ? 'CREDIT_CARD' : b?.forma === 'PIX' ? 'PIX' : ''
    if (nome.length < 3 || nome.length > 120 || !/^[\p{L}][\p{L} .'-]+$/u.test(nome)) return falha('Informe seu nome completo.', 400, cors)
    if (!cpfCnpjValido(doc)) return falha('CPF ou CNPJ inválido.', 400, cors)
    if (!forma) return falha('Escolha Pix ou cartão.', 400, cors)

    // ---------------------------------------------------------- pagou e o aviso do ASAAS não chegou? confere na fonte antes de cobrar de novo
    const { data: abertos } = await db.from('pedidos').select(COLUNAS_PEDIDO).eq('user_id', user.id)
      .in('status', ['pendente', 'vencido', 'cancelado']).not('asaas_payment_id', 'is', null)
      .gte('criado_em', new Date(Date.now() - 60 * 86_400_000).toISOString()).order('criado_em', { ascending: false }).limit(5)
    for (const a of (abertos ?? []) as Pedido[]) {
      if ((await conferirNoAsaas(a).catch(() => a.status)) === 'pago') return falha('Seu pagamento já foi confirmado. Atualize a página para ver sua série.', 409, cors)
    }

    // ---------------------------------------------------------- cobrança pendente da mesma forma e ainda válida: reaproveita
    const { data: pend } = await db.from('pedidos').select('id, forma, invoice_url, expira_em, cupom, indicador_id, valor_centavos, plano, licenca_id')
      .eq('user_id', user.id).eq('status', 'pendente').order('criado_em', { ascending: false }).limit(1)
    const p0 = pend?.[0]
    const mesmoPreco = p0 && p0.cupom === preco.cupom && p0.indicador_id === preco.indicadorId && p0.valor_centavos === preco.total
      && p0.plano === preco.plano.id && (p0.licenca_id ?? null) === (lic?.id ?? null)
    if (p0?.invoice_url && mesmoPreco && p0.forma === forma && p0.expira_em && Date.parse(p0.expira_em) > Date.now()) {
      return json({ invoiceUrl: p0.invoice_url, reaproveitada: true }, 200, cors)
    }

    // ---------------------------------------------------------- anti-abuso: 5 cobranças/dia por conta
    const { count } = await db.from('pedidos').select('id', { count: 'exact', head: true })
      .eq('user_id', user.id).gte('criado_em', new Date(Date.now() - 86_400_000).toISOString())
    if ((count ?? 0) >= 5) return falha('Muitas tentativas hoje. Tente amanhã ou fale com o suporte.', 429, cors)

    // ---------------------------------------------------------- cliente no ASAAS (guardamos só o id cus_...)
    const { data: cli } = await db.from('clientes_asaas').select('asaas_customer_id').eq('user_id', user.id).maybeSingle()
    let customerId = cli?.asaas_customer_id as string | undefined
    if (customerId) {
      // atualiza nome/CPF no ASAAS (o dado fica lá, não aqui)
      await asaas(`/customers/${customerId}`, { method: 'PUT', body: JSON.stringify({ name: nome, cpfCnpj: doc }) })
    } else {
      const c = await asaas('/customers', {
        method: 'POST',
        body: JSON.stringify({ name: nome, cpfCnpj: doc, email: user.email, externalReference: user.id, notificationDisabled: false }),
      })
      customerId = String(c.id)
      const { error: ec } = await db.from('clientes_asaas').insert({ user_id: user.id, asaas_customer_id: customerId })
      if (ec && ec.code !== '23505') throw ec
    }

    // ---------------------------------------------------------- pedido + cobrança
    if (p0) {
      const { error: ecan } = await db.from('pedidos').update({ status: 'cancelado', atualizado_em: new Date().toISOString() }).eq('id', p0.id)
      if (ecan) throw ecan
      // a cobrança antiga também sai do ASAAS, para não haver dois Pix válidos
      const { data: velho } = await db.from('pedidos').select('asaas_payment_id').eq('id', p0.id).maybeSingle()
      if (velho?.asaas_payment_id) await asaas(`/payments/${velho.asaas_payment_id}`, { method: 'DELETE' }).catch(() => {})
    }
    const centavos = preco.total
    const vence = dataBR(1)
    const { data: ped, error: ep } = await db.from('pedidos')
      .insert({
        user_id: user.id, valor_centavos: centavos, valor_bruto_centavos: preco.bruto, desconto_centavos: preco.desconto,
        cupom: preco.cupom, indicador_id: preco.indicadorId, forma, expira_em: `${vence}T23:59:59-03:00`,
        plano: preco.plano.id, meses: preco.plano.meses, licenca_id: lic?.id ?? null,
        produto: lic ? 'revolution-renovacao' : 'revolution-plano',
      }).select('id').single()
    if (ep || !ped) throw ep ?? new Error('pedido')

    const pagamento: Record<string, unknown> = {
      customer: customerId,
      billingType: forma, // só Pix ou cartão (sem boleto)
      value: centavos / 100,
      dueDate: vence,
      description: `PES 2027 Revolution — plano ${preco.plano.nome} (${preco.plano.meses === 1 ? '1 mês' : preco.plano.meses + ' meses'} de atualizações)`
        + (lic ? ' · renovação' : ' · licença para 1 PC') + (preco.cupom ? ` · cupom ${preco.cupom}` : ''),
      externalReference: ped.id,
    }
    const sucesso = Deno.env.get('ASAAS_SUCCESS_URL') // só funciona se o domínio estiver cadastrado no ASAAS
    if (sucesso) pagamento.callback = { successUrl: sucesso, autoRedirect: true }

    const p = await asaas('/payments', { method: 'POST', body: JSON.stringify(pagamento) })
    const invoiceUrl = String(p.invoiceUrl ?? '')
    if (!FATURA_RE.test(invoiceUrl)) throw new Error('invoiceUrl inesperada')

    // Sem o id gravado o webhook não acha o pedido: se não gravar, não entrega a fatura.
    // A cobrança é apagada no ASAAS (para ninguém pagar algo que o site não liga) e o pedido fica cancelado.
    const { error: eg } = await db.from('pedidos').update({
      asaas_payment_id: String(p.id), invoice_url: invoiceUrl, atualizado_em: new Date().toISOString(),
    }).eq('id', ped.id)
    if (eg) {
      console.error('criar-cobranca: não gravou a cobrança no pedido', ped.id, String(p.id), eg.message)
      await asaas(`/payments/${p.id}`, { method: 'DELETE' }).catch((e) => console.error('criar-cobranca: não apagou a cobrança', String(p.id), e instanceof Error ? e.message : e))
      await db.from('pedidos').update({ status: 'cancelado', atualizado_em: new Date().toISOString() }).eq('id', ped.id)
      return falha('Não foi possível registrar a cobrança. Nada foi cobrado; tente de novo em alguns minutos.', 500, cors)
    }

    return json({ invoiceUrl }, 200, cors)
  } catch (e) {
    console.error('criar-cobranca', e instanceof Error ? e.message : e)
    return falha('Não foi possível gerar a cobrança agora. Tente de novo em alguns minutos.', 502, cors)
  }
})
