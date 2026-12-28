// Confirmação de pagamento compartilhada pelo webhook do ASAAS e pela conferência ativa (conferir-pagamento).
// Sempre busca o pagamento na API do ASAAS (fonte da verdade) e confere status, valor e externalReference.
// Idempotente: chamar duas vezes não cria segunda licença nem segunda comissão.
import { admin, asaas, gerarSerial } from './comum.ts'

export const PAGO = new Set(['CONFIRMED', 'RECEIVED', 'RECEIVED_IN_CASH'])
export const ESTORNADO = new Set(['REFUNDED', 'CHARGEBACK_REQUESTED', 'CHARGEBACK_DISPUTE', 'AWAITING_CHARGEBACK_REVERSAL'])

export type Pedido = { id: string; user_id: string; valor_centavos: number; status: string; cupom: string | null; indicador_id: string | null; asaas_payment_id?: string | null }
export const COLUNAS_PEDIDO = 'id, user_id, valor_centavos, status, cupom, indicador_id, asaas_payment_id'

/** Comissão de quem indicou (COMISSAO_PCT do valor pago, liberada em 7 dias) + uso do cupom. */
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

/** Marca o pedido como pago e garante a licença. `p` = pagamento lido da API do ASAAS. Devolve false se não confere. */
export async function confirmarPago(ped: Pedido, p: Record<string, unknown>): Promise<boolean> {
  const db = admin()
  const valorOk = Math.round(Number(p.value) * 100) >= ped.valor_centavos
  if (!PAGO.has(String(p.status)) || !valorOk || String(p.externalReference) !== ped.id) {
    console.warn('pagamento não confere', ped.asaas_payment_id, p.status, p.value)
    return false
  }
  const agora = new Date().toISOString()
  const primeiraVez = ped.status !== 'pago'
  const { error: eu } = await db.from('pedidos').update({ status: 'pago', pago_em: agora, atualizado_em: agora, invoice_url: null }).eq('id', ped.id)
  if (eu) throw eu
  if (primeiraVez) await registrarIndicacao(ped)
  const { data: lic } = await db.from('licencas').select('id, status').eq('pedido_id', ped.id).maybeSingle()
  if (!lic) {
    let feito = false
    for (let i = 0; i < 5 && !feito; i++) {
      const { error } = await db.from('licencas').insert({ user_id: ped.user_id, pedido_id: ped.id, serial: gerarSerial() })
      if (!error) feito = true
      else if (error.code !== '23505') throw error
      else {
        // 23505 pode ser a série repetida (tenta outra) ou a licença já criada por uma chamada simultânea
        const { data: l2 } = await db.from('licencas').select('id').eq('pedido_id', ped.id).maybeSingle()
        if (l2) feito = true
      }
    }
    if (!feito) throw new Error('não consegui gerar a série')
  } else if (lic.status !== 'ativa') {
    const { error } = await db.from('licencas').update({ status: 'ativa' }).eq('id', lic.id)
    if (error) throw error
  }
  return true
}

/** Estorno/chargeback: pedido estornado, licença revogada, comissão não paga cancelada. */
export async function estornar(ped: Pedido) {
  const db = admin()
  const agora = new Date().toISOString()
  const { error: e1 } = await db.from('pedidos').update({ status: 'estornado', atualizado_em: agora }).eq('id', ped.id)
  if (e1) throw e1
  const { error: e2 } = await db.from('licencas').update({ status: 'revogada' }).eq('pedido_id', ped.id)
  if (e2) throw e2
  const { data: com, error: e3 } = await db.from('comissoes').select('id, status').eq('pedido_id', ped.id).maybeSingle()
  if (e3) throw e3
  if (com && com.status !== 'paga') {
    const { error: e4 } = await db.from('comissoes').update({ status: 'cancelada', saque_id: null }).eq('id', com.id)
    if (e4) throw e4
  } else if (com) console.warn('estorno com comissão já paga', ped.id)
}

/** Confere um pedido pendente direto na API do ASAAS e aplica o resultado. Devolve o status final do pedido. */
export async function conferirNoAsaas(ped: Pedido): Promise<string> {
  if (!ped.asaas_payment_id) return ped.status
  const p = await asaas(`/payments/${ped.asaas_payment_id}`)
  const st = String(p.status)
  if (PAGO.has(st)) return (await confirmarPago(ped, p)) ? 'pago' : ped.status   // vale também para 'cancelado' por troca de forma
  if (ESTORNADO.has(st) && ped.status === 'pago') { await estornar(ped); return 'estornado' }
  const agora = new Date().toISOString()
  if (st === 'OVERDUE' && ped.status === 'pendente') {
    const { error } = await admin().from('pedidos').update({ status: 'vencido', invoice_url: null, atualizado_em: agora }).eq('id', ped.id)
    if (error) throw error
    return 'vencido'
  }
  if (p.deleted === true && ped.status === 'pendente') {
    const { error } = await admin().from('pedidos').update({ status: 'cancelado', invoice_url: null, atualizado_em: agora }).eq('id', ped.id)
    if (error) throw error
    return 'cancelado'
  }
  return ped.status
}
