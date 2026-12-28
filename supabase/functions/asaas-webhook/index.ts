// POST /functions/v1/asaas-webhook   (chamado pelo ASAAS; deploy com --no-verify-jwt)
// Segurança:
//  1. o cabeçalho asaas-access-token tem que ser igual ao ASAAS_WEBHOOK_TOKEN (tempo constante);
//  2. o corpo NÃO é confiado: o pagamento é buscado de novo na API do ASAAS pelo id;
//  3. valor, status e externalReference (id do pedido) são conferidos antes de liberar a licença;
//  4. idempotente: o mesmo evento repetido não cria segunda licença;
//  5. nada do pagamento é gravado além do status (sem dados do pagador);
//  6. comissão de indicação e uso de cupom só contam na PRIMEIRA confirmação do pedido
//     (cartão manda CONFIRMED e depois RECEIVED) e são desfeitos no estorno.
import { admin, asaas, env, iguaisSeguro, json } from '../_shared/comum.ts'
import { COLUNAS_PEDIDO, confirmarPago, estornar, type Pedido } from '../_shared/pagamento.ts'

const EVT_PAGO = new Set(['PAYMENT_CONFIRMED', 'PAYMENT_RECEIVED'])
const EVT_ESTORNO = new Set(['PAYMENT_REFUNDED', 'PAYMENT_CHARGEBACK_REQUESTED', 'PAYMENT_CHARGEBACK_DISPUTE'])
const EVT_CANCELA = new Set(['PAYMENT_DELETED', 'PAYMENT_CREDIT_CARD_CAPTURE_REFUSED'])
const EVT_VENCIDO = new Set(['PAYMENT_OVERDUE'])

type Evento = { id?: string; event?: string; payment?: { id?: string } }

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ ok: false }, 405)

  const token = req.headers.get('asaas-access-token') ?? ''
  if (!iguaisSeguro(token, env('ASAAS_WEBHOOK_TOKEN'))) {
    console.warn('webhook com token inválido')
    return json({ ok: false }, 401)
  }

  const txt = await req.text()
  if (txt.length > 64_000) return json({ ok: false }, 413)
  let ev: Evento
  try { ev = JSON.parse(txt) } catch { return json({ ok: true, ignorado: 'json' }) }

  const evento = String(ev.event ?? '')
  const paymentId = String(ev.payment?.id ?? '')
  const eventoId = String(ev.id ?? `${evento}:${paymentId}`).slice(0, 200)
  // o ASAAS gera ids com "_" depois do prefixo (ex.: pay_0_5aqoptgmb62wa2)
  if (!/^pay_[A-Za-z0-9_]+$/.test(paymentId)) {
    console.warn('webhook sem id de pagamento válido', evento, paymentId.slice(0, 60))
    return json({ ok: true, ignorado: 'sem pagamento' })
  }

  const db = admin()
  const { data: ja } = await db.from('webhook_eventos').select('id').eq('id', eventoId).maybeSingle()
  if (ja) return json({ ok: true, repetido: true })
  const registrar = async () => {
    // falhar aqui só faz o mesmo evento ser processado de novo (idempotente): loga e segue
    const { error } = await db.from('webhook_eventos').insert({ id: eventoId, evento, referencia: paymentId })
    if (error && error.code !== '23505') console.error('webhook_eventos', eventoId, error.message)
  }

  try {
    const { data: ped, error: ebusca } = await db.from('pedidos').select(COLUNAS_PEDIDO).eq('asaas_payment_id', paymentId).maybeSingle<Pedido>()
    if (ebusca) throw ebusca // erro de banco: 500, o ASAAS reenvia (não marca como "pedido desconhecido")
    if (!ped) { await registrar(); return json({ ok: true, ignorado: 'pedido desconhecido' }) }
    const agora = new Date().toISOString()

    if (EVT_PAGO.has(evento)) {
      const p = await asaas(`/payments/${paymentId}`) // confere na fonte, não no corpo recebido
      if (!(await confirmarPago(ped, p))) { await registrar(); return json({ ok: true, ignorado: 'não confere' }) }
    } else if (EVT_ESTORNO.has(evento)) {
      await estornar(ped)
    } else if (EVT_CANCELA.has(evento) && ped.status !== 'pago') {
      const { error } = await db.from('pedidos').update({ status: 'cancelado', invoice_url: null, atualizado_em: agora }).eq('id', ped.id)
      if (error) throw error
    } else if (EVT_VENCIDO.has(evento) && ped.status === 'pendente') {
      const { error } = await db.from('pedidos').update({ status: 'vencido', invoice_url: null, atualizado_em: agora }).eq('id', ped.id)
      if (error) throw error
    }

    await registrar()
    return json({ ok: true })
  } catch (e) {
    // 500 faz o ASAAS reenviar depois; o processamento é idempotente
    console.error('asaas-webhook', evento, paymentId, e instanceof Error ? e.message : e)
    return json({ ok: false }, 500)
  }
})
