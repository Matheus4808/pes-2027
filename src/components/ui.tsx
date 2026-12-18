import type { ReactNode } from 'react'
import { motion } from 'framer-motion'

/** Marca do patch: PES 2027 / REVOLUTION (igual ao canto do menu principal no jogo). */
export function Logo({ size = 'md', onClick, claro = false }: { size?: 'sm' | 'md' | 'lg'; onClick?: () => void; claro?: boolean }) {
  const cls = `logo logo--${size}${claro ? ' logo--claro' : ''}`
  const inner = (
    <>
      <span className="logo__pes">PES 2027</span>
      <span className="logo__rev">REVOLUTION</span>
    </>
  )
  return onClick ? (
    <button type="button" className={cls} onClick={onClick} aria-label="PES 2027 Revolution — voltar ao início">{inner}</button>
  ) : (
    <span className={cls} aria-label="PES 2027 Revolution">{inner}</span>
  )
}

export function SectionTitle({ kicker, children, lead, center = false }: { kicker: string; children: ReactNode; lead?: ReactNode; center?: boolean }) {
  return (
    <Reveal className={`stitle${center ? ' stitle--center' : ''}`}>
      <p className="kicker">{kicker}</p>
      <h2>{children}</h2>
      {lead && <p className="lead">{lead}</p>}
    </Reveal>
  )
}

export function Reveal({ children, className, delay = 0, as = 'div' }: { children: ReactNode; className?: string; delay?: number; as?: 'div' | 'li' | 'article' }) {
  const M = motion[as]
  return (
    <M className={className} initial={{ opacity: 0, y: 22 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-60px' }} transition={{ duration: 0.55, delay, ease: [0.22, 1, 0.36, 1] }}>
      {children}
    </M>
  )
}

/** Moldura de print do jogo (cantos e barra no estilo dos cards do menu). */
export function Print({ src, alt, legenda, prioridade = false }: { src: string; alt: string; legenda?: string; prioridade?: boolean }) {
  return (
    <figure className="print">
      <img src={src} alt={alt} width={1600} height={900} loading={prioridade ? 'eager' : 'lazy'} decoding="async" {...(prioridade ? { fetchPriority: 'high' as const } : {})} />
      {legenda && <figcaption>{legenda}</figcaption>}
    </figure>
  )
}
