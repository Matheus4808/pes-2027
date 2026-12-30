// Preço da compra: valor do PLANO (tabela public.planos) - cupom; e quem indicou (convite ou dono do cupom).
// Tudo decidido aqui, no servidor. O navegador só manda o id do plano e os códigos digitados.
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.49.4'

export type Plano = { id: string; nome: string; meses: number; valor_centavos: number; disponivel_ate: string | null; so_primeira_compra: boolean }
export type Preco = {
  bruto: number; desconto: number; total: number; percentual: number
  cupom: string | null; convite: string | null; indicadorId: string | null
  plano: Plano
}
type Erro = { erro: string; status: number }

const CONVITE_RE = /^[0-9A-HJKMNP-TV-Z]{6}$/
const CUPOM_RE = /^[A-Z0-9_-]{3,20}$/
const TENTATIVAS_HORA = 20
const PLANO_RE = /^[a-z]{3,20}$/

/** Plano válido e à venda agora. `renovacao` = a conta já tem licença (pré-venda é só para a 1ª compra). */
export async function lerPlano(db: SupabaseClient, planoIn: unknown, renovacao: boolean): Promise<Plano | Erro> {
  const id = typeof planoIn === 'string' ? planoIn.trim().toLowerCase() : ''
  if (!PLANO_RE.test(id)) return { erro: 'Escolha um plano.', status: 400 }
  const { data: p, error } = await db.from('planos')
    .select('id, nome, meses, valor_centavos, disponivel_ate, so_primeira_compra').eq('id', id).eq('ativo', true).maybeSingle()
  if (error) throw error
  if (!p) return { erro: 'Plano indisponível.', status: 400 }
  if (p.disponivel_ate && Date.parse(p.disponivel_ate) <= Date.now()) return { erro: `O plano ${p.nome} não está mais disponível.`, status: 400 }
  if (p.so_primeira_compra && renovacao) return { erro: `O plano ${p.nome} vale só para a primeira compra. Escolha outro plano para renovar.`, status: 400 }
  return p as Plano
}

/** Código como o usuário digitou -> forma canônica (maiúsculas, sem espaços; no convite O->0, I/L->1). */
export const normalizarConvite = (v: unknown) =>
  typeof v === 'string' ? v.toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1') : ''
export const normalizarCupom = (v: unknown) => (typeof v === 'string' ? v.toUpperCase().replace(/\s/g, '') : '')

export async function calcularPreco(db: SupabaseClient, userId: string, planoIn: unknown, cupomIn: unknown, conviteIn: unknown, renovacao: boolean): Promise<Preco | Erro> {
  const plano = await lerPlano(db, planoIn, renovacao)
  if ('erro' in plano) return plano
  const bruto = plano.valor_centavos
  let indicadorId: string | null = null
  let convite: string | null = null

  // ------------------------------------------------------------ convite (só na 1ª compra: renovação não gera comissão de convite)
  const cv = renovacao ? '' : normalizarConvite(conviteIn)
  if (cv) {
    if (!CONVITE_RE.test(cv)) return { erro: 'Código de convite inválido. Ele tem 6 letras e números.', status: 400 }
    const { data } = await db.from('convites').select('user_id').eq('codigo', cv).maybeSingle()
    if (!data) return { erro: 'Código de convite não encontrado.', status: 400 }
    if (data.user_id === userId) return { erro: 'Esse é o seu próprio código de convite. Ele é para os seus amigos.', status: 400 }
    indicadorId = data.user_id
    convite = cv
  }

  // ------------------------------------------------------------ cupom
  let percentual = 0
  let cupom: string | null = null
  const cp = normalizarCupom(cupomIn)
  if (cp) {
    // anti força bruta: no máximo 20 cupons testados por hora por conta
    const { count } = await db.from('tentativas_cupom').select('id', { count: 'exact', head: true })
      .eq('user_id', userId).gte('criado_em', new Date(Date.now() - 3_600_000).toISOString())
    if ((count ?? 0) >= TENTATIVAS_HORA) return { erro: 'Muitos cupons testados. Tente de novo daqui a uma hora.', status: 429 }
    await db.from('tentativas_cupom').insert({ user_id: userId })

    const invalido: Erro = { erro: 'Cupom inválido ou fora do prazo.', status: 400 }
    if (!CUPOM_RE.test(cp)) return invalido
    const { data: c } = await db.from('cupons').select('codigo, percentual, inicio, fim, ativo, max_usos, usos, dono_id').eq('codigo', cp).maybeSingle()
    const agora = Date.now()
    if (!c || !c.ativo || Date.parse(c.inicio) > agora || (c.fim && Date.parse(c.fim) <= agora)) return invalido
    if (c.max_usos != null && c.usos >= c.max_usos) return { erro: 'Esse cupom já atingiu o limite de usos.', status: 400 }
    percentual = c.percentual
    cupom = c.codigo
    // cupom de criador de conteúdo: a venda conta como indicação dele (o convite digitado tem prioridade)
    if (!indicadorId && c.dono_id && c.dono_id !== userId) indicadorId = c.dono_id
  }

  const desconto = Math.round((bruto * percentual) / 100)
  const total = bruto - desconto
  if (total < 500) return { erro: 'Cupom inválido ou fora do prazo.', status: 400 } // o ASAAS não cobra menos de R$ 5
  return { bruto, desconto, total, percentual, cupom, convite, indicadorId, plano }
}
