/* Planos de acesso às atualizações. Só VITRINE: o preço e o período cobrados vêm da tabela
   public.planos no Supabase (a Edge Function criar-cobranca ignora qualquer valor vindo do navegador).
   Se mudar um preço, mude nos dois lugares: aqui e na migração/tabela planos. */

export type PlanoId = 'prevenda' | 'mensal' | 'trimestral' | 'semestral' | 'anual'

export interface Plano {
  id: PlanoId
  nome: string
  meses: number
  centavos: number
  /** texto curto embaixo do preço */
  periodo: string
  selo?: string
  /** só aparece até esta data (fuso de Brasília) */
  ate?: string
  /** pré-venda: só na primeira compra */
  soPrimeira?: boolean
}

export const PREVENDA_ATE = '2027-01-10T23:59:59-03:00'

export const planos: Plano[] = [
  { id: 'prevenda', nome: 'Pré-venda', meses: 12, centavos: 9990, periodo: '12 meses de atualizações', selo: 'Até 10/01', ate: PREVENDA_ATE, soPrimeira: true },
  { id: 'mensal', nome: 'Mensal', meses: 1, centavos: 2990, periodo: 'renova por mês' },
  { id: 'trimestral', nome: 'Trimestral', meses: 3, centavos: 4990, periodo: 'renova a cada 3 meses' },
  { id: 'semestral', nome: 'Semestral', meses: 6, centavos: 6990, periodo: 'renova a cada 6 meses' },
  { id: 'anual', nome: 'Anual', meses: 12, centavos: 11990, periodo: 'renova por ano', selo: 'Melhor custo' },
]

export const reais = (c: number) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
export const porMes = (p: Plano) => reais(Math.round(p.centavos / p.meses))
/** economia em relação a pagar o mensal pelo mesmo período */
export const economia = (p: Plano) => {
  const mensal = planos.find((x) => x.id === 'mensal')!
  const cheio = mensal.centavos * p.meses
  return p.meses > 1 && cheio > p.centavos ? Math.round((1 - p.centavos / cheio) * 100) : 0
}

/** planos à venda agora (a pré-venda some sozinha depois de 10/01/2027) */
export const planosAVenda = (agora = Date.now(), renovacao = false) =>
  planos.filter((p) => (!p.ate || Date.parse(p.ate) > agora) && !(renovacao && p.soPrimeira))

export const prevendaAberta = (agora = Date.now()) => Date.parse(PREVENDA_ATE) > agora
