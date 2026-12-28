// POST /functions/v1/conferir-pagamento   (deploy com --no-verify-jwt; a autorização é feita aqui dentro)
//
// Cliente (site, usuário logado: Authorization: Bearer <jwt>):
//   {}  -> confere no ASAAS os pedidos pendentes/vencidos/cancelados (60 dias) DESTE usuário; se algum foi pago,
//          marca pago e gera a série na hora. Assim a série aparece mesmo se o webhook atrasar ou falhar.
//
// Admin (cabeçalho x-admin-token = ASAAS_WEBHOOK_TOKEN; usado pelo supabase\admin.ps1 no PC do dono):
//   { acao: "conciliar" }              -> confere TODOS os pedidos pendentes/vencidos dos últimos 60 dias
//   { acao: "listar" }                 -> pedidos + séries com o e-mail de cada conta
//   { acao: "cortesia", email: "..." } -> cria pedido de cortesia (pago, R$ 0,01 simbólico) + série para a conta
import { admin, corsDe, env, falha, gerarSerial, iguaisSeguro, json, lerJson } from '../_shared/comum.ts'
import { COLUNAS_PEDIDO, conferirNoAsaas, type Pedido } from '../_shared/pagamento.ts'

type Corpo = { acao?: unknown; email?: unknown }
const DIAS = 60

async function pendentes(userId?: string): Promise<Pedido[]> {
  let q = admin().from('pedidos').select(COLUNAS_PEDIDO).in('status', ['pendente', 'vencido', 'cancelado'])
    .not('asaas_payment_id', 'is', null).gte('criado_em', new Date(Date.now() - DIAS * 86_400_000).toISOString())
    .order('criado_em', { ascending: false }).limit(userId ? 5 : 500)
  if (userId) q = q.eq('user_id', userId)
  const { data, error } = await q
  if (error) throw error
  return (data ?? []) as Pedido[]
}

async function emails(): Promise<Map<string, string>> {
  const m = new Map<string, string>()
  for (let page = 1; page < 50; page++) {
    const { data, error } = await admin().auth.admin.listUsers({ page, perPage: 1000 })
    if (error) throw error
    for (const u of data.users) m.set(u.id, u.email ?? '')
    if (data.users.length < 1000) break
  }
  return m
}

Deno.serve(async (req) => {
  const cors = corsDe(req)
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
  if (req.method !== 'POST') return falha('Método não permitido.', 405, cors)
  const db = admin()

  try {
    // ------------------------------------------------------------------ admin
    const tokenAdmin = req.headers.get('x-admin-token') ?? ''
    if (tokenAdmin !== '') {
      if (!iguaisSeguro(tokenAdmin, env('ASAAS_WEBHOOK_TOKEN'))) return falha('Não autorizado.', 401)
      const b = await lerJson<Corpo>(req)
      const acao = typeof b?.acao === 'string' ? b.acao : ''

      if (acao === 'conciliar') {
        const lista = await pendentes()
        const res: Record<string, number> = {}
        const erros: string[] = []
        const liberados: { email: string; serial: string | null }[] = []
        const em = await emails()
        for (const p of lista) {
          try {
            const st = await conferirNoAsaas(p); res[st] = (res[st] ?? 0) + 1
            if (st === 'pago') {
              const { data: l } = await db.from('licencas').select('serial').eq('pedido_id', p.id).maybeSingle()
              liberados.push({ email: em.get(p.user_id) ?? '?', serial: l?.serial ?? null })
            }
          } catch (e) { erros.push(`${em.get(p.user_id) ?? p.id}: ${e instanceof Error ? e.message : e}`) }
        }
        return json({ ok: true, conferidos: lista.length, resultado: res, liberados, erros })
      }

      if (acao === 'listar') {
        const em = await emails()
        const { data: peds, error: e1 } = await db.from('pedidos').select('id, user_id, status, forma, valor_centavos, produto, criado_em, pago_em')
          .order('criado_em', { ascending: false }).limit(1000)
        if (e1) throw e1
        const { data: lics, error: e2 } = await db.from('licencas').select('pedido_id, serial, status, ativada, ativada_em').limit(5000)
        if (e2) throw e2
        const porPedido = new Map((lics ?? []).map((l) => [l.pedido_id, l]))
        return json({
          ok: true,
          pedidos: (peds ?? []).map((p) => {
            const l = porPedido.get(p.id)
            return { email: em.get(p.user_id) ?? '?', status: p.status, forma: p.forma, valor: p.valor_centavos / 100, produto: p.produto,
              criado_em: p.criado_em, pago_em: p.pago_em, serial: l?.serial ?? null, licenca: l?.status ?? null, ativada: l?.ativada ?? false }
          }),
        })
      }

      if (acao === 'cortesia') {
        const email = typeof b?.email === 'string' ? b.email.trim().toLowerCase() : ''
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return falha('E-mail inválido.', 400)
        const em = await emails()
        const userId = [...em.entries()].find(([, e]) => e.toLowerCase() === email)?.[0]
        if (!userId) return falha('Nenhuma conta com esse e-mail. A pessoa precisa se cadastrar no site antes.', 404)
        const { data: ja } = await db.from('licencas').select('serial').eq('user_id', userId).eq('status', 'ativa').limit(1)
        if (ja?.length) return json({ ok: true, email, serial: ja[0].serial, ja_tinha: true })
        const agora = new Date().toISOString()
        const { data: ped, error: ep } = await db.from('pedidos').insert({
          user_id: userId, produto: 'cortesia', valor_centavos: 1, status: 'pago', forma: 'PIX', pago_em: agora, atualizado_em: agora,
        }).select('id').single()
        if (ep || !ped) throw ep ?? new Error('pedido')
        for (let i = 0; i < 5; i++) {
          const serial = gerarSerial()
          const { error } = await db.from('licencas').insert({ user_id: userId, pedido_id: ped.id, serial })
          if (!error) return json({ ok: true, email, serial })
          if (error.code !== '23505') throw error
        }
        throw new Error('não consegui gerar a série')
      }
      return falha('Ação desconhecida.', 400)
    }

    // ------------------------------------------------------------------ cliente logado
    if (!cors['Access-Control-Allow-Origin']) return falha('Origem não permitida.', 403, cors)
    const jwt = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
    const { data: u, error: eu } = await db.auth.getUser(jwt)
    if (eu || !u?.user) return falha('Faça login de novo.', 401, cors)
    let pago = false
    for (const p of await pendentes(u.user.id)) if ((await conferirNoAsaas(p)) === 'pago') pago = true
    return json({ ok: true, pago }, 200, cors)
  } catch (e) {
    console.error('conferir-pagamento', e instanceof Error ? e.message : e)
    return falha('Não foi possível conferir agora. Tente de novo em alguns minutos.', 502, cors)
  }
})
