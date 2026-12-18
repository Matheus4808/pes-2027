import { supabase } from './supabase'
import { irPara } from './rota'

export const scrollToId = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

/** Botões de compra: logado vai para a área do cliente (onde paga), senão para o login/cadastro. */
export const comprar = async () => {
  const { data } = await supabase.auth.getSession()
  irPara(data.session ? '/conta' : '/entrar')
}

export const prefersReducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

export const navItems: [label: string, id: string][] = [
  ['Exclusivo', 'exclusivo'],
  ['Realismo', 'realismo'],
  ['Brasil', 'brasil'],
  ['Pré-venda', 'pre-venda'],
  ['FAQ', 'faq'],
]
