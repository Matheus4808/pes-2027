import { useEffect, useRef, useState, type ComponentType } from 'react'
import { useInView } from 'framer-motion'
import {
  BadgeCheck, Ban, BookOpen, Briefcase, Building2, CalendarClock, ChartLine, Check, FilePen, Flag, Flame, Globe, GraduationCap,
  Handshake, HeartPulse, IdCard, Landmark, Lock, Mic, Radio, RefreshCw, Save, Scale, Share2, Shield, ShieldCheck, ShoppingCart, Shuffle,
  Sparkles, Sprout, Trophy, Tv, UserRound, Users, Wallet, Wrench,
} from 'lucide-react'
import type { LucideProps } from 'lucide-react'
import mlHub from '../assets/img/tema-ml-hub.webp'
import placarTv from '../assets/img/tema-placar-tv.webp'
import { brasil, exclusivos, inclui, mensal, novidades, passos, realismo, requisitos, stats, totalModulos, type Icone } from '../data/patch'
import { economia, planosAVenda, porMes, prevendaAberta, reais, type Plano } from '../data/planos'
import { site } from '../config/site'
import { comprar, prefersReducedMotion } from '../lib/nav'
import { Print, Reveal, SectionTitle } from './ui'

const icones: Record<Icone, ComponentType<LucideProps>> = {
  handshake: Handshake, scale: Scale, file: FilePen, shuffle: Shuffle, mic: Mic, share: Share2, briefcase: Briefcase, user: UserRound,
  users: Users, book: BookOpen, landmark: Landmark, building: Building2, badge: BadgeCheck, flame: Flame, ban: Ban, wallet: Wallet,
  shield: Shield, save: Save, cards: IdCard, flag: Flag, cross: HeartPulse, sprout: Sprout, radio: Radio, tv: Tv,
  globe: Globe, chart: ChartLine, trophy: Trophy, sprout2: GraduationCap,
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
        <SectionTitle kicker="Só no Revolution" lead="Nenhum outro patch tem isso. São sistemas novos, escritos do zero sobre o Football Life 26, que mudam o que acontece antes, durante e depois de cada jogo.">
          {totalModulos} módulos <i>exclusivos.</i>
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

/* ------------------------------------------------------------------ planos */
function CardPlano({ p }: { p: Plano }) {
  const eco = economia(p)
  const destaque = p.id === 'prevenda' || (p.id === 'anual' && !prevendaAberta())
  return (
    <Reveal as="article" className={`plano${destaque ? ' plano--destaque' : ''}`}>
      {p.selo && <span className="plano__selo">{p.selo}</span>}
      <h3>{p.nome}</h3>
      <p className="plano__preco"><b>{reais(p.centavos)}</b><span>{p.periodo}</span></p>
      <p className="plano__mes">
        {p.meses > 1 ? <>equivale a <b>{porMes(p)}/mês</b></> : <>sem compromisso</>}
        {eco > 0 && <em>economize {eco}%</em>}
      </p>
      <ul className="plano__lista">
        <li><Check size={15} aria-hidden="true" />{p.meses === 1 ? '1 mês' : `${p.meses} meses`} de atualizações</li>
        <li><Check size={15} aria-hidden="true" />Número de série para 1 PC</li>
        <li><Check size={15} aria-hidden="true" />{p.soPrimeira ? 'Preço de pré-venda na primeira compra' : 'Renove ou troque de plano quando quiser'}</li>
      </ul>
      <button type="button" className={`btn btn--block ${destaque ? 'btn--volt' : 'btn--vio'}`} onClick={() => void comprar(p.id)} aria-label={`Escolher o plano ${p.nome}`}>
        <ShoppingCart size={17} aria-hidden="true" /> Escolher
      </button>
    </Reveal>
  )
}

export function Planos() {
  const lista = planosAVenda()
  return (
    <section id="planos" className="section planos">
      <div className="prevenda__arco" aria-hidden="true" />
      <div className="container">
        <SectionTitle center kicker="Planos" lead="Você escolhe por quanto tempo quer receber as atualizações. O jogo é seu: se o plano vencer, ele continua funcionando na última versão que você recebeu.">
          Escolha o seu <i>plano.</i>
        </SectionTitle>
        <div className={`planos__grid planos__grid--${lista.length}`}>
          {lista.map((p) => <CardPlano key={p.id} p={p} />)}
        </div>
        <div className="planos__info">
          <p><RefreshCw size={15} aria-hidden="true" /> <b>Sem cobrança automática.</b> Para renovar ou fazer upgrade, é só escolher um plano na área do cliente. O tempo novo soma com o que ainda falta.</p>
          <p><CalendarClock size={15} aria-hidden="true" /> <b>Plano vencido?</b> O jogo continua abrindo normalmente, só não recebe as versões novas até você renovar.</p>
          <p><Lock size={15} aria-hidden="true" /> Pix ou cartão pela página segura do ASAAS. <ShieldCheck size={15} aria-hidden="true" /> Não guardamos cartão, CPF nem dados bancários.</p>
        </div>

        <div className="prevenda__grid planos__como">
          <div>
            <h3 className="planos__h3">Como comprar</h3>
            <ol className="passos-venda">
              {passos.map((p) => (
                <li key={p.n}><b>{p.n}</b><div><h3>{p.titulo}</h3><p>{p.texto}</p></div></li>
              ))}
            </ol>
          </div>
          <div>
            <h3 className="planos__h3">Requisitos e o que vem incluído</h3>
            <dl className="req">
              {requisitos.map((r) => <div key={r.label}><dt>{r.label}</dt><dd>{r.value}</dd></div>)}
            </dl>
            <ul className="checks planos__inclui">
              {inclui.map((it) => <li key={it}><Check size={16} aria-hidden="true" />{it}</li>)}
            </ul>
          </div>
        </div>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ novidades da 1.0 */
export function Novidades() {
  const [aba, setAba] = useState(0)
  const g = novidades[aba]
  return (
    <section id="novidades" className="section novidades">
      <div className="container">
        <SectionTitle kicker="Versão 1.0 · 28/12/2026" lead="Tudo o que entrou no lançamento do PES 2027 Revolution. E todo mês chega mais pelo launcher.">
          O que tem <i>na versão 1.0.</i>
        </SectionTitle>
        <div className="nov">
          <div className="nov__abas" role="tablist" aria-label="Novidades por área">
            {novidades.map((n, i) => (
              <button key={n.titulo} type="button" role="tab" aria-selected={i === aba} className={i === aba ? 'is-on' : ''} onClick={() => setAba(i)}>
                {n.titulo}<small>{n.itens.length}</small>
              </button>
            ))}
          </div>
          <ul className="nov__lista" role="tabpanel" aria-label={g.titulo}>
            {g.itens.map((it) => <li key={it}><Check size={16} aria-hidden="true" />{it}</li>)}
          </ul>
        </div>
      </div>
    </section>
  )
}

const ICONES_MENSAL = { users: Users, trophy: Trophy, sparkles: Sparkles, wrench: Wrench } as const

/** Faixa "atualizações todo mês": o que o plano ativo recebe. */
export function Mensal() {
  return (
    <section className="section mensal" aria-labelledby="mensal-titulo">
      <div className="container">
        <Reveal className="mensal__faixa">
          <div>
            <p className="kicker">Atualização mensal</p>
            <h2 id="mensal-titulo">Plano ativo. <em>Atualiza todo mês.</em></h2>
            <p>Enquanto o seu plano estiver ativo, a {site.edition} recebe uma atualização nova todos os meses, direto pelo launcher, baixando só o que mudou.</p>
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
