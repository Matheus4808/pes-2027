import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, ShoppingCart } from 'lucide-react'
import { site, type SocialKey } from '../config/site'
import { Logo } from './ui'
import { comprar, navItems, scrollToId } from '../lib/nav'
import { irPara } from '../lib/rota'

const year = new Date().getFullYear()

const socialLabels: Record<SocialKey, string> = { discord: 'Discord', youtube: 'YouTube', instagram: 'Instagram', tiktok: 'TikTok' }

export function FinalCta() {
  return (
    <section className="final">
      <div className="container final__inner">
        <h2>Seu clube. Sua carreira. <i>O futebol de verdade.</i></h2>
        <p>{site.edition} por {site.price}{site.presale ? ' na pré-venda' : ''}.</p>
        <div className="final__ctas">
          <button type="button" className="btn btn--vio btn--lg" onClick={() => void comprar()}><ShoppingCart size={18} aria-hidden="true" /> {site.presale ? 'Garantir na pré-venda' : 'Comprar agora'}</button>
          <button type="button" className="btn btn--ghost btn--lg" onClick={() => scrollToId('faq')}>Tirar dúvidas <ArrowRight size={18} aria-hidden="true" /></button>
        </div>
      </div>
    </section>
  )
}

export function Footer() {
  const socials = (Object.keys(site.social) as SocialKey[]).filter((k) => site.social[k])
  return (
    <footer className="footer">
      <div className="container footer__grid">
        <div className="footer__brand">
          <Logo size="md" claro onClick={() => scrollToId('inicio')} />
          <p>Exclusividade e realismo para o seu PES 2021.</p>
          {socials.length > 0 && (
            <div className="footer__social">
              {socials.map((k) => <a key={k} href={site.social[k]} target="_blank" rel="noopener noreferrer">{socialLabels[k]}</a>)}
            </div>
          )}
        </div>
        <div>
          <h4>Navegação</h4>
          {navItems.map(([label, id]) => <button key={id} type="button" onClick={() => scrollToId(id)}>{label}</button>)}
        </div>
        <div>
          <h4>Cliente</h4>
          <button type="button" onClick={() => irPara('/entrar')}>Entrar / Criar conta</button>
          <button type="button" onClick={() => irPara('/conta')}>Área do cliente</button>
          {site.contactEmail && <a href={`mailto:${site.contactEmail}`}>Suporte</a>}
        </div>
      </div>
      <div className="container footer__legal">
        <p>
          PES 2027 Revolution é um projeto de fã independente, sem vínculo com a KONAMI. eFootball, PES e Pro Evolution Soccer são marcas da KONAMI.
          Nomes de clubes, competições e marcas citados pertencem aos respectivos proprietários e aparecem apenas para identificar o conteúdo do jogo.
        </p>
        <p>© {year} PES 2027 Revolution</p>
      </div>
    </footer>
  )
}

/** Barra fixa de compra no celular, aparece depois do hero e some na seção de pré-venda. */
export function MobileCta() {
  const [show, setShow] = useState(false)
  useEffect(() => {
    const onScroll = () => {
      const pv = document.getElementById('pre-venda')?.getBoundingClientRect()
      const naOferta = pv ? pv.top < window.innerHeight && pv.bottom > 0 : false
      setShow(window.scrollY > window.innerHeight * 0.8 && !naOferta)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  return (
    <AnimatePresence>
      {show && (
        <motion.div className="mcta" initial={{ y: 80 }} animate={{ y: 0 }} exit={{ y: 80 }} transition={{ duration: 0.25 }}>
          <div>
            <b>{site.edition}</b>
            <span>{site.presale ? 'Pré-venda' : 'Disponível'} · {site.price}</span>
          </div>
          <button type="button" className="btn btn--vio btn--sm" onClick={() => void comprar()}><ShoppingCart size={15} aria-hidden="true" /> Garantir</button>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
