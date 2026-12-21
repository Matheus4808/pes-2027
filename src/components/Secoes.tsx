import { useEffect, useRef, useState, type ComponentType } from 'react'
import { useInView } from 'framer-motion'
import {
  ArrowRight, BadgeCheck, Building2, ChartLine, Check, FilePen, Flag, Flame, Globe, Handshake, HeartPulse,
  IdCard, Landmark, Lock, Mic, Scale, Share2, ShieldCheck, ShoppingCart, Shuffle, Sparkles, Sprout, Trophy, Users, Wrench,
} from 'lucide-react'
import type { LucideProps } from 'lucide-react'
import mlHub from '../assets/img/tema-ml-hub.webp'
import placarTv from '../assets/img/tema-placar-tv.webp'
import { brasil, exclusivos, inclui, mensal, passos, realismo, requisitos, stats, type Icone } from '../data/patch'
import { site } from '../config/site'
import { comprar, prefersReducedMotion } from '../lib/nav'
import { Logo, Print, Reveal, SectionTitle } from './ui'

const icones: Record<Icone, ComponentType<LucideProps>> = {
  handshake: Handshake, scale: Scale, file: FilePen, shuffle: Shuffle, mic: Mic, share: Share2,
  landmark: Landmark, building: Building2, badge: BadgeCheck, flame: Flame,
  cards: IdCard, flag: Flag, cross: HeartPulse, sprout: Sprout, globe: Globe, chart: ChartLine,
}

/* ------------------------------------------------------------------ números */
function Contador({ to, suffix }: { to: number; suffix: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const inView = useInView(ref, { once: true, margin: '-40px' })
  const [reduced] = useState(prefersReducedMotion)
  const [n, setN] = useState(0)
  useEffect(() => {
    if (!inView || reduced) return
    let raf = 0
    const t0 = performance.now()
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / 1300)
      setN(Math.round(to * (1 - Math.pow(1 - p, 3))))
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [inView, reduced, to])
  return <span ref={ref}>{(reduced ? to : n).toLocaleString('pt-BR')}{suffix && <em>{suffix}</em>}</span>
}

export function Numeros() {
  return (
    <section id="numeros" className="numeros" aria-label="O patch em números">
      <div className="container numeros__grid">
        {stats.map((s, i) => (
          <Reveal key={s.label} className="num" delay={i * 0.06}>
            <b><Contador to={s.value} suffix={s.suffix} /></b>
            <span>{s.label}</span>
            <small>{s.note}</small>
          </Reveal>
        ))}
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ exclusividade */
export function Exclusivo() {
  const [aba, setAba] = useState(exclusivos[0].id)
  const grupo = exclusivos.find((g) => g.id === aba) ?? exclusivos[0]
  return (
    <section id="exclusivo" className="section exclusivo">
      <div className="container">
        <SectionTitle kicker="Só no Revolution" lead="Nenhum outro patch tem isso. São sistemas novos, escritos do zero para o PES 2021, que mudam o que acontece antes, durante e depois de cada jogo.">
          16 módulos <i>exclusivos.</i>
        </SectionTitle>

        <div className="ex">
          <div className="ex__menu" role="tablist" aria-label="Grupos de módulos">
            {exclusivos.map((g, i) => (
              <button key={g.id} type="button" role="tab" id={`tab-${g.id}`} aria-selected={g.id === aba} aria-controls="ex-painel" className={g.id === aba ? 'is-on' : ''} onClick={() => setAba(g.id)}>
                <span>0{i + 1}</span>
                <b>{g.nome}</b>
                <small>{g.itens.length} módulos</small>
              </button>
            ))}
          </div>

          <div className="ex__painel" id="ex-painel" role="tabpanel" aria-labelledby={`tab-${grupo.id}`}>
            <p className="ex__frase">{grupo.frase}</p>
            <div className="ex__grid">
              {grupo.itens.map((m) => {
                const I = icones[m.icone]
                return (
                  <article key={m.titulo} className="mod">
                    <span className="mod__ico"><I size={20} aria-hidden="true" /></span>
                    <h3>{m.titulo}</h3>
                    <p>{m.texto}</p>
                  </article>
                )
              })}
            </div>
          </div>
        </div>

        <Reveal className="ex__ml">
          <Print src={mlHub} alt="Menu da Master League do PES 2027 Revolution com calendário, tabela, elenco e notícias" legenda="Master League com o novo menu · imagem real do jogo" />
          <div>
            <p className="kicker">Master League nova</p>
            <h3>Tudo da sua carreira <i>numa tela só.</i></h3>
            <p>Calendário, tabela do grupo, próximos jogos, finanças, torcida e notícias no mesmo painel. Do menu você entra em
              Negociações, Departamentos, Redes, Coletiva e Mundo vivo sem passar pelas telas antigas do jogo.</p>
          </div>
        </Reveal>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ realismo */
export function Realismo() {
  return (
    <section id="realismo" className="section realismo">
      <div className="container">
        <SectionTitle center kicker="Realismo" lead="Cada detalhe foi pesquisado no futebol real: regulamentos, calendário, transmissão, dinheiro e até o tempo de recuperação de uma lesão.">
          Parece transmissão. <i>Joga como o Brasil.</i>
        </SectionTitle>
        <ol className="pilares">
          {realismo.map((p, i) => (
            <Reveal as="li" key={p.n} className="pilar" delay={(i % 3) * 0.06}>
              <b>{p.n}</b>
              <h3>{p.titulo}</h3>
              <p>{p.texto}</p>
            </Reveal>
          ))}
        </ol>
        <Reveal className="realismo__print">
          <Print src={placarTv} alt="Partida com placar no estilo de transmissão de TV" legenda="Placar no estilo da transmissão · imagem real do jogo" />
        </Reveal>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ Brasil */
export function Brasil() {
  return (
    <section id="brasil" className="section brasil">
      <div className="container">
        <SectionTitle kicker="Futebol brasileiro" lead="Da Série A ao estadual do seu estado. Com acesso, rebaixamento, mata-mata e as datas certas.">
          O Brasil inteiro, <i>do jeito certo.</i>
        </SectionTitle>
        <div className="br">
          <div className="br__div">
            {brasil.nacional.map((d, i) => (
              <Reveal key={d.nome} className="divisao" delay={i * 0.05}>
                <b>{d.nome}</b>
                <span>{d.nota}</span>
              </Reveal>
            ))}
          </div>
          <Reveal className="br__bloco">
            <h3>Copas e continentais</h3>
            <ul className="tags">{brasil.copas.map((c) => <li key={c}>{c}</li>)}</ul>
            <h3>Base</h3>
            <ul className="tags">{brasil.base.map((c) => <li key={c}>{c}</li>)}</ul>
            <h3>E fora do Brasil</h3>
            <p>{brasil.mundo}</p>
          </Reveal>
        </div>
        <Reveal className="br__est">
          <h3><span>50</span> estaduais com regulamento real</h3>
          <ul className="tags tags--claro">{brasil.estaduais.map((e) => <li key={e}>{e}</li>)}</ul>
        </Reveal>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ pré-venda */
export function PreVenda() {
  return (
    <section id="pre-venda" className="section prevenda">
      <div className="prevenda__arco" aria-hidden="true" />
      <div className="container prevenda__grid">
        <div>
          <SectionTitle kicker={site.presale ? 'Pré-venda' : 'Venda liberada'} lead={site.presale
            ? 'Quem compra agora garante o menor preço, recebe a série na hora e é o primeiro a baixar no lançamento.'
            : 'Compre, receba a série na hora e baixe pelo launcher.'}>
            Garanta a sua <i>{site.edition}.</i>
          </SectionTitle>
          <ol className="passos-venda">
            {passos.map((p) => (
              <li key={p.n}><b>{p.n}</b><div><h3>{p.titulo}</h3><p>{p.texto}</p></div></li>
            ))}
          </ol>
          <dl className="req">
            {requisitos.map((r) => <div key={r.label}><dt>{r.label}</dt><dd>{r.value}</dd></div>)}
          </dl>
        </div>

        <Reveal as="article" className="oferta">
          <span className="oferta__selo">{site.presale ? 'Pré-venda' : 'Disponível'}</span>
          <Logo size="sm" claro />
          <h3>{site.edition}</h3>
          <p className="preco preco--claro">
            {site.priceFrom && <s>{site.priceFrom}</s>}
            <b>{site.price}</b>
            <span>pagamento único · <span className="preco__mensal">atualizações todo mês</span></span>
          </p>
          <ul className="checks">
            {inclui.map((it) => <li key={it}><Check size={16} aria-hidden="true" />{it}</li>)}
          </ul>
          <button type="button" className="btn btn--volt btn--block btn--lg" onClick={() => void comprar()}>
            <ShoppingCart size={18} aria-hidden="true" /> {site.presale ? 'Garantir na pré-venda' : 'Comprar agora'} <ArrowRight size={18} aria-hidden="true" />
          </button>
          <p className="oferta__seguro"><Lock size={13} aria-hidden="true" /> Pix ou cartão pela página segura do ASAAS</p>
          <p className="oferta__seguro"><ShieldCheck size={13} aria-hidden="true" /> Não guardamos cartão, CPF nem dados bancários</p>
        </Reveal>
      </div>
    </section>
  )
}

const ICONES_MENSAL = { users: Users, trophy: Trophy, sparkles: Sparkles, wrench: Wrench } as const

/** Faixa "atualizações todo mês": deixa claro que a compra não é por ano. */
export function Mensal() {
  return (
    <section className="section mensal" aria-labelledby="mensal-titulo">
      <div className="container">
        <Reveal className="mensal__faixa">
          <div>
            <p className="kicker">Compra única</p>
            <h2 id="mensal-titulo">Paga uma vez. <em>Atualiza todo mês.</em></h2>
            <p>Não é um patch por ano: quem tem a {site.edition} recebe uma atualização nova todos os meses, direto pelo launcher, sem pagar de novo.</p>
          </div>
          <ul className="mensal__lista">
            {mensal.map((m) => {
              const I = ICONES_MENSAL[m.icone]
              return <li key={m.titulo}><I size={22} aria-hidden="true" /><b>{m.titulo}</b><span>{m.texto}</span></li>
            })}
          </ul>
        </Reveal>
      </div>
    </section>
  )
}
