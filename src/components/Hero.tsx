import { motion } from 'framer-motion'
import { ArrowRight, Lock, ShoppingCart } from 'lucide-react'
import menuClaro from '../assets/img/tema-menu-claro.webp'
import { comprar, scrollToId } from '../lib/nav'
import { site } from '../config/site'

const ease = [0.22, 1, 0.36, 1] as const

export function Hero() {
  return (
    <section id="inicio" className="hero">
      <div className="hero__arco" aria-hidden="true"><i /><i /><i /></div>

      <div className="container hero__inner">
        <div className="hero__copy">
          <motion.p className="hero__selo" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease }}>
            <span>{site.presale ? 'Pré-venda aberta' : 'Venda liberada'}</span> {site.edition} · PES 2021 no PC
          </motion.p>
          <motion.h1 initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.06, ease }}>
            Não é um patch.<br />É o futebol <em>de verdade.</em>
          </motion.h1>
          <motion.p className="hero__lead" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.14, ease }}>
            Uma carreira que você nunca jogou: contrato com o presidente, torcida que cobra, coletiva depois do jogo, mercado com
            regras reais e o Brasil inteiro da Série A aos estaduais. <strong>16 módulos que só existem aqui.</strong>
          </motion.p>

          <motion.div className="hero__compra" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.22, ease }}>
            <div className="preco">
              {site.priceFrom && <s>{site.priceFrom}</s>}
              <b>{site.price}</b>
              <span>pagamento único · <span className="preco__mensal">atualizações todo mês</span></span>
            </div>
            <div className="hero__ctas">
              <button type="button" className="btn btn--vio btn--lg" onClick={() => void comprar()}>
                <ShoppingCart size={18} aria-hidden="true" /> {site.presale ? 'Garantir na pré-venda' : 'Comprar agora'}
              </button>
              <button type="button" className="btn btn--ghost btn--lg" onClick={() => scrollToId('exclusivo')}>
                O que vem no patch <ArrowRight size={16} aria-hidden="true" />
              </button>
            </div>
            <p className="hero__seguro"><Lock size={13} aria-hidden="true" /> Pix ou cartão pelo ASAAS · licença para 1 PC</p>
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
