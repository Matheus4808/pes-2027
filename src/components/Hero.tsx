import { motion } from 'framer-motion'
import { ArrowRight, Lock, ShoppingCart } from 'lucide-react'
import menuClaro from '../assets/img/tema-menu-claro.webp'
import { scrollToId } from '../lib/nav'
import { site } from '../config/site'
import { totalModulos } from '../data/patch'
import { planos, prevendaAberta, reais } from '../data/planos'

const ease = [0.22, 1, 0.36, 1] as const

export function Hero() {
  const pre = prevendaAberta()
  const destaque = planos.find((p) => p.id === (pre ? 'prevenda' : 'anual'))!
  const mensal = planos.find((p) => p.id === 'mensal')!
  return (
    <section id="inicio" className="hero">
      <div className="hero__arco" aria-hidden="true"><i /><i /><i /></div>

      <div className="container hero__inner">
        <div className="hero__copy">
          <motion.p className="hero__selo" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease }}>
            <span>{pre ? 'Lançado · pré-venda até 10/01' : 'Disponível agora'}</span> {site.edition} · Football Life 26 no PC
          </motion.p>
          <motion.h1 initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.06, ease }}>
            Não é um patch.<br />É o futebol <em>de verdade.</em>
          </motion.h1>
          <motion.p className="hero__lead" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.14, ease }}>
            Uma carreira que você nunca jogou: contrato com o presidente, torcida que cobra, coletiva depois do jogo, mercado com
            regras reais e o Brasil inteiro de 2027, da Série A aos estaduais. <strong>{totalModulos} módulos que só existem aqui.</strong>
          </motion.p>

          <motion.div className="hero__compra" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.22, ease }}>
            <div className="preco">
              {pre && <s>{reais(planos.find((p) => p.id === 'anual')!.centavos)}</s>}
              <b>{reais(destaque.centavos)}</b>
              <span>{pre ? 'pré-venda: 12 meses de atualizações' : 'plano anual: 12 meses de atualizações'} · <span className="preco__mensal">ou {reais(mensal.centavos)} por mês</span></span>
            </div>
            <div className="hero__ctas">
              <button type="button" className="btn btn--vio btn--lg" onClick={() => scrollToId('planos')}>
                <ShoppingCart size={18} aria-hidden="true" /> Ver os planos
              </button>
              <button type="button" className="btn btn--ghost btn--lg" onClick={() => scrollToId('exclusivo')}>
                O que vem no patch <ArrowRight size={16} aria-hidden="true" />
              </button>
            </div>
            <p className="hero__seguro"><Lock size={13} aria-hidden="true" /> Pix ou cartão pelo ASAAS · sem cobrança automática · licença para 1 PC</p>
          </motion.div>
        </div>

        <motion.figure className="hero__tela" initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.9, delay: 0.15, ease }}>
          <img src={menuClaro} alt="Menu principal do PES 2027 Revolution no tema claro, com Entre em Campo, Master League, Crie sua Lenda, Replays e Ajustes" width={1600} height={900} fetchPriority="high" />
          <figcaption>Menu principal · imagem real do jogo</figcaption>
        </motion.figure>
      </div>
    </section>
  )
}
