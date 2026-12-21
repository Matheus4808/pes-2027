// POST /functions/v1/saque   (exige usuário logado)
// Corpo: { chavePix }
// Junta as comissões de indicação já liberadas (7 dias após o pagamento) num pedido de saque.
// O pagamento do saque é feito por você, via Pix, no painel. Ao marcar o saque como "pago"
// ou "recusado" no Supabase, a chave Pix é apagada do banco (gatilho fechar_saque).
import { admin, corsDe, falha, json, lerJson } from '../_shared/comum.ts'

const reais = (c: number) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

/** Aceita os 5 tipos de chave Pix: CPF, CNPJ, e-mail, celular e chave aleatória. Devolve a forma canônica. */
function chavePix(v: unknown): string {
  if (typeof v !== 'string') return ''
  const t = v.trim()
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(t)) return t.toLowerCase()
  if (/^[^\s@]{1,64}@[^\s@]{1,70}\.[a-z]{2,}$/i.test(t)) return t.toLowerCase()
  const d = t.replace(/\D/g, '')
  if (/^\+/.test(t) && /^55\d{10,11}$/.test(d)) return '+' + d
  if (d.length === 11 || d.length === 14) return d
  if (/^\d{10,11}$/.test(d)) return '+55' + d
  return ''
}

Deno.serve(async (req) => {
  const cors = corsDe(req)
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
  if (req.method !== 'POST') return falha('Método não permitido.', 405, cors)
  if (!cors['Access-Control-Allow-Origin']) return falha('Origem não permitida.', 403, cors)

  try {
    const jwt = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
    const { data: u, error: eu } = await admin().auth.getUser(jwt)
    if (eu || !u?.user) return falha('Faça login de novo.', 401, cors)

    const b = await lerJson<{ chavePix?: unknown }>(req)
    const chave = chavePix(b?.chavePix)
    if (!chave) return falha('Informe uma chave Pix válida (CPF, CNPJ, e-mail, celular ou chave aleatória).', 400, cors)

    const minimo = Number(Deno.env.get('SAQUE_MINIMO_CENTAVOS') ?? '500')
    const { data, error } = await admin().rpc('solicitar_saque', { p_user: u.user.id, p_chave: chave, p_minimo: minimo })
    if (error) throw error
    const r = data as { ok?: boolean; erro?: string; valor?: number; disponivel?: number }
    if (r.erro === 'aberto') return falha('Você já tem um saque em andamento. Aguarde ele ser pago.', 409, cors)
    if (r.erro === 'minimo') return falha(`O saque mínimo é ${reais(minimo)}. Disponível agora: ${reais(r.disponivel ?? 0)}.`, 400, cors)
    return json({ ok: true, valor: r.valor }, 200, cors)
  } catch (e) {
    console.error('saque', e instanceof Error ? e.message : e)
    return falha('Não foi possível pedir o saque agora. Tente de novo em alguns minutos.', 502, cors)
  }
})
