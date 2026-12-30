import { supabase } from './supabase'
import { irPara } from './rota'

export const scrollToId = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

const PLANO_KEY = 'pes27_plano'
const PLANO_RE = /^(prevenda|mensal|trimestral|semestral|anual)$/

/** Plano escolhido na vitrine (só a pré-seleção do formulário; o preço é sempre o do servidor). */
export const planoEscolhido = (): string => {
  try { const v = sessionStorage.getItem(PLANO_KEY) ?? ''; return PLANO_RE.test(v) ? v : '' } catch { return '' }
}

/** Botões de compra: logado vai para a área do cliente (onde paga), senão para o login/cadastro. */
export const comprar = async (plano?: string) => {
  if (plano && PLANO_RE.test(plano)) { try { sessionStorage.setItem(PLANO_KEY, plano) } catch { /* modo privado */ } }
  const { data } = await supabase.auth.getSession()
  irPara(data.session ? '/conta' : '/entrar')
}

export const prefersReducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

export const navItems: [label: string, id: string][] = [
  ['Exclusivo', 'exclusivo'],
  ['Realismo', 'realismo'],
  ['Brasil', 'brasil'],
  ['Novidades', 'novidades'],
  ['Planos', 'planos'],
  ['FAQ', 'faq'],
]
