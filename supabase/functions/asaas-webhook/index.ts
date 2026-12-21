// POST /functions/v1/asaas-webhook   (chamado pelo ASAAS; deploy com --no-verify-jwt)
// Segurança:
//  1. o cabeçalho asaas-access-token tem que ser igual ao ASAAS_WEBHOOK_TOKEN (tempo constante);
//  2. o corpo NÃO é confiado: o pagamento é buscado de novo na API do ASAAS pelo id;
//  3. valor, status e externalReference (id do pedido) são conferidos antes de liberar a licença;
//  4. idempotente: o mesmo evento repetido não cria segunda licença;
//  5. nada do pagamento é gravado além do status (sem dados do pagador);
//  6. comissão de indicação e uso de cupom só contam na PRIMEIRA confirmação do pedido
//     (cartão manda CONFIRMED e depois RECEIVED) e são desfeitos no estorno.
import { admin, asaas, env, gerarSerial, iguaisSeguro, json } from '../_shared/comum.ts'

const PAGO = new Set(['CONFIRMED', 'RECEIVED', 'RECEIVED_IN_CASH'])
const EVT_PAGO = new Set(['PAYMENT_CONFIRMED', 'PAYMENT_RECEIVED'])
const EVT_ESTORNO = new Set(['PAYMENT_REFUNDED', 'PAYMENT_CHARGEBACK_REQUESTED', 'PAYMENT_CHARGEBACK_DISPUTE'])
const EVT_CANCELA = new Set(['PAYMENT_DELETED', 'PAYMENT_CREDIT_CARD_CAPTURE_REFUSED'])
const EVT_VENCIDO = new Set(['PAYMENT_OVERDUE'])

type Evento = { id?: string; event?: string; payment?: { id?: string } }
type Pedido = { id: string; user_id: string; valor_centavos: number; status: string; cupom: string | null; indicador_id: string | null }

/** Comissão de quem indicou (10% do valor pago, liberada em 7 dias) + uso do cupom. */
async function registrarIndicacao(ped: Pedido) {
  const db = admin()
  if (ped.cupom) {
    const { error } = await db.rpc('contar_uso_cupom', { p_codigo: ped.cupom })
    if (error) console.error('contar_uso_cupom', error.message)
  }
  if (!ped.indicador_id || ped.indicador_id === ped.user_id) return
  const pct = Math.min(100, Math.max(1, Number(Deno.env.get('COMISSAO_PCT') ?? '10')))
  const valor = Math.floor((ped.valor_centavos * pct) / 100)
  if (valor <= 0) return
  const { error } = await db.from('comissoes').insert({
    indicador_id: ped.indicador_id, pedido_id: ped.id, valor_centavos: valor, percentual: pct,
    libera_em: new Date(Date.now() + 7 * 86_400_000).toISOString(),
  })
  if (error && error.code !== '23505') throw error
}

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
  if (!/^pay_[A-Za-z0-9]+$/.test(paymentId)) return json({ ok: true, ignorado: 'sem pagamento' })

  const db = admin()
  const { data: ja } = await db.from('webhook_eventos').select('id').eq('id', eventoId).maybeSingle()
  if (ja) return json({ ok: true, repetido: true })
  const registrar = () => db.from('webhook_eventos').insert({ id: eventoId, evento, referencia: paymentId })

  try {
    const { data: ped } = await db.from('pedidos').select('id, user_id, valor_centavos, status, cupom, indicador_id').eq('asaas_payment_id', paymentId).maybeSingle()
    if (!ped) { await registrar(); return json({ ok: true, ignorado: 'pedido desconhecido' }) }
    const agora = new Date().toISOString()

    if (EVT_PAGO.has(evento)) {
      const p = await asaas(`/payments/${paymentId}`) // confere na fonte, não no corpo recebido
      const valorOk = Math.round(Number(p.value) * 100) >= ped.valor_centavos
      if (!PAGO.has(String(p.status)) || !valorOk || String(p.externalReference) !== ped.id) {
        console.warn('pagamento não confere', paymentId, p.status, p.value)
        await registrar()
        return json({ ok: true, ignorado: 'não confere' })
      }
      const primeiraVez = ped.status !== 'pago'
      await db.from('pedidos').update({ status: 'pago', pago_em: agora, atualizado_em: agora, invoice_url: null }).eq('id', ped.id)
      if (primeiraVez) await registrarIndicacao(ped)
      const { data: lic } = await db.from('licencas').select('id, status').eq('pedido_id', ped.id).maybeSingle()
      if (!lic) {
        for (let i = 0; i < 5; i++) {
          const { error } = await db.from('licencas').insert({ user_id: ped.user_id, pedido_id: ped.id, serial: gerarSerial() })
          if (!error) break
          if (error.code !== '23505') throw error
        }
      } else if (lic.status !== 'ativa') {
        await db.from('licencas').update({ status: 'ativa' }).eq('id', lic.id)
      }
    } else if (EVT_ESTORNO.has(evento)) {
      await db.from('pedidos').update({ status: 'estornado', atualizado_em: agora }).eq('id', ped.id)
      await db.from('licencas').update({ status: 'revogada' }).eq('pedido_id', ped.id)
      // comissão ainda não paga é cancelada; se já foi paga, fica registrado no log para acerto manual
      const { data: com } = await db.from('comissoes').select('id, status').eq('pedido_id', ped.id).maybeSingle()
      if (com && com.status !== 'paga') await db.from('comissoes').update({ status: 'cancelada', saque_id: null }).eq('id', com.id)
      else if (com) console.warn('estorno com comissão já paga', ped.id)
    } else if (EVT_CANCELA.has(evento) && ped.status !== 'pago') {
      await db.from('pedidos').update({ status: 'cancelado', invoice_url: null, atualizado_em: agora }).eq('id', ped.id)
    } else if (EVT_VENCIDO.has(evento) && ped.status === 'pendente') {
      await db.from('pedidos').update({ status: 'vencido', invoice_url: null, atualizado_em: agora }).eq('id', ped.id)
    }

    await registrar()
    return json({ ok: true })
  } catch (e) {
    // 500 faz o ASAAS reenviar depois; o processamento é idempotente
    console.error('asaas-webhook', evento, paymentId, e instanceof Error ? e.message : e)
    return json({ ok: false }, 500)
  }
})
