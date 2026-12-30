import { useCallback, useEffect, useRef, useState } from 'react'
import { BadgePercent, CalendarCheck, CalendarX, Check, Clock, Copy, CreditCard, Gift, Infinity as Infinito, QrCode, Download, ExternalLink, Eye, EyeOff, KeyRound, Lock, LogOut, MonitorCheck, MonitorX, RefreshCw, Share2, ShoppingCart, Users, Wallet } from 'lucide-react'
import { chamarFuncao, supabase, useSessao } from '../lib/supabase'
import { irPara, urlAbsoluta } from '../lib/rota'
import { planoEscolhido } from '../lib/nav'
import { economia, planos, planosAVenda, porMes, type PlanoId } from '../data/planos'
import { conviteGuardado, linkConvite, normalizarConvite } from '../lib/convite'
import { Aviso, LayoutConta } from './Layout'

type Licenca = { id: string; serial: string; status: 'ativa' | 'revogada'; ativada: boolean; ativada_em: string | null; criado_em: string; acesso_ate: string | null; plano: string | null; origem: 'compra' | 'cortesia' }
type Pedido = { id: string; status: string; forma: 'PIX' | 'CREDIT_CARD'; valor_centavos: number; desconto_centavos: number; cupom: string | null; invoice_url: string | null; expira_em: string | null; criado_em: string; pago_em: string | null; plano: string | null; meses: number | null }
type Arquivo = { id: string; nome: string; versao: string | null; tamanho: string | null; url: string }

// launcher: o mesmo link público que a tabela downloads usa (o arquivo sozinho não instala nada sem a série)
const LAUNCHER_URL = 'https://pub-b5212a0b1f4343b6a6d32241f2a7a816.r2.dev/launcher/PES2027-Revolution-Launcher.exe'

const FATURA_RE = /^https:\/\/([a-z0-9-]+\.)*asaas\.com\//

const mascaraDoc = (v: string) => {
  const d = v.replace(/\D/g, '').slice(0, 14)
  if (d.length <= 11) return d.replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2')
  return d.replace(/^(\d{2})(\d)/, '$1.$2').replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d)/, '.$1/$2').replace(/(\d{4})(\d)/, '$1-$2')
}
const dataBR = (s: string | null) => (s ? new Date(s).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '')
const reais = (c: number) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })


export function Conta() {
  const sessao = useSessao()
  const [carregado, setCarregado] = useState(false)
  const [licencas, setLicencas] = useState<Licenca[]>([])
  const [pedido, setPedido] = useState<Pedido | null>(null)
  const [arquivos, setArquivos] = useState<Arquivo[]>([])
  const [erro, setErro] = useState('')
  // volta do ASAAS: ?pagamento=ok (só aviso; a licença sai pelo webhook ou pela conferência direta no ASAAS)
  const [retorno] = useState(() => new URLSearchParams(window.location.search).get('pagamento'))

  useEffect(() => { if (sessao === null) irPara('/entrar') }, [sessao])
  useEffect(() => { if (retorno) window.history.replaceState({}, '', window.location.pathname) }, [retorno])

  const carregar = useCallback(async () => {
    const [l, p, a] = await Promise.all([
      supabase.from('licencas').select('id, serial, status, ativada, ativada_em, criado_em, acesso_ate, plano, origem').order('criado_em', { ascending: false }),
      supabase.from('pedidos').select('id, status, forma, valor_centavos, desconto_centavos, cupom, invoice_url, expira_em, criado_em, pago_em, plano, meses').order('criado_em', { ascending: false }).limit(1),
      supabase.from('downloads').select('id, nome, versao, tamanho, url').order('ordem'),
    ])
    if (l.error || p.error) setErro('Não foi possível carregar seus dados. Atualize a página.')
    setLicencas((l.data as Licenca[]) ?? [])
    setPedido(((p.data as Pedido[]) ?? [])[0] ?? null)
    setArquivos(((a.data as Arquivo[]) ?? []).filter((x) => /^https:\/\//.test(x.url)))
    setCarregado(true)
  }, [])

  useEffect(() => { if (sessao) carregar() }, [sessao, carregar])

  // confere o pagamento direto no ASAAS (não depende só do webhook): ao abrir a página e a cada 15 s enquanto houver pedido em aberto
  const conferir = useCallback(async () => {
    const r = await chamarFuncao<{ pago?: boolean }>('conferir-pagamento', {})
    if (r.dados?.pago) await carregar()
  }, [carregar])
  const conferiuInicio = useRef(false)
  useEffect(() => {
    if (!carregado || conferiuInicio.current) return
    conferiuInicio.current = true
    if (pedido && pedido.status !== 'pago' && pedido.status !== 'estornado') conferir()
  }, [carregado, licencas, pedido, conferir])

  const ativa = licencas.find((l) => l.status === 'ativa')
  const [trocar, setTrocar] = useState(false)
  const pendente = !trocar && pedido?.status === 'pendente' && !!pedido.invoice_url && !!pedido.expira_em && Date.parse(pedido.expira_em) > Date.now()
  const aguardando = retorno === 'ok' && (!ativa || pedido?.status !== 'pago')
  const vencida = !!ativa && !!ativa.acesso_ate && Date.parse(ativa.acesso_ate) <= Date.now()
  const [renovar, setRenovar] = useState(false)

  // pagamento pendente: confere sozinho a cada 15 s enquanto a aba está visível
  useEffect(() => {
    if (!pendente && !aguardando) return
    const t = setInterval(() => { if (document.visibilityState === 'visible') { conferir(); carregar() } }, 15_000)
    return () => clearInterval(t)
  }, [pendente, aguardando, carregar, conferir])

  if (!sessao) return <LayoutConta><p className="conta-carregando">Carregando…</p></LayoutConta>
  const nome = (sessao.user.user_metadata?.nome as string | undefined)?.split(' ')[0]

  return (
    <LayoutConta largo>
      <div className="conta-cab">
        <div>
          <p className="kicker">Área do cliente</p>
          <h1>Olá{nome ? `, ${nome}` : ''}!</h1>
          <p className="conta-email">{sessao.user.email}</p>
        </div>
        <Sair />
      </div>

      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      {aguardando && carregado && <Aviso tipo="ok">Pagamento recebido. Estamos liberando seu plano: esta página se atualiza sozinha em instantes.</Aviso>}
      {retorno === 'cancelado' && !ativa && <Aviso>Pagamento não concluído. Você pode tentar de novo quando quiser.</Aviso>}
      {!carregado && <p className="conta-carregando">Carregando sua conta…</p>}

      {carregado && ativa && <InstalarLauncher arquivo={arquivos.find((a) => a.id === 'launcher')} />}
      {carregado && ativa && <CartaoLicenca licenca={ativa} arquivos={arquivos.filter((a) => a.id !== 'launcher')} onRenovar={() => { setRenovar(true); setTimeout(() => document.getElementById('renovar')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50) }} />}
      {carregado && !ativa && licencas.some((l) => l.status === 'revogada') && (
        <Aviso tipo="erro">Sua licença foi revogada (estorno ou contestação do pagamento). Fale com o suporte se isso for um engano.</Aviso>
      )}
      {carregado && pendente && pedido && <Pendente pedido={pedido} onAtualizar={carregar} onTrocar={() => setTrocar(true)} />}
      {carregado && !ativa && !pendente && <Comprar onCriada={carregar} conviteConta={(sessao.user.user_metadata?.convite as string | undefined) ?? ''} />}
      {carregado && ativa && ativa.acesso_ate && !pendente && (renovar || vencida) && <Comprar renovacao={ativa} onCriada={carregar} conviteConta="" />}
      {carregado && <Indicacoes />}

      <Seguranca email={sessao.user.email ?? ''} />
    </LayoutConta>
  )
}

function InstalarLauncher({ arquivo }: { arquivo?: Arquivo }) {
  const url = arquivo?.url ?? LAUNCHER_URL
  const info = [arquivo?.versao ? `Versão ${arquivo.versao}` : '', arquivo?.tamanho ?? '3 MB', 'Windows 10 e 11'].filter(Boolean).join(' · ')
  return (
    <section className="conta-card conta-card--destaque launcher-cta">
      <div>
        <p className="ed__tag"><Download size={14} aria-hidden="true" /> Comece por aqui</p>
        <h2 className="conta-h2">Instale o launcher do PES 2027 Revolution</h2>
        <p className="conta-nota">Ele baixa o jogo completo, ativa sua série neste PC, traz as atualizações mensais e o gerenciador de mods. {info}.</p>
      </div>
      <a className="btn btn--volt btn--lg" href={url} download rel="noopener"><Download size={18} aria-hidden="true" /> Baixar o launcher</a>
    </section>
  )
}

function CartaoLicenca({ licenca, arquivos, onRenovar }: { licenca: Licenca; arquivos: Arquivo[]; onRenovar: () => void }) {
  const [ver, setVer] = useState(false)
  const [copiado, setCopiado] = useState(false)
  const copiar = async () => {
    try { await navigator.clipboard.writeText(licenca.serial); setCopiado(true); setTimeout(() => setCopiado(false), 2000) } catch { setVer(true) }
  }
  const oculto = '•••••-•••••-•••••-•••••-' + licenca.serial.slice(-5)

  return (
    <section className="conta-grid">
      <article className="conta-card conta-card--destaque">
        <p className="ed__tag"><KeyRound size={14} aria-hidden="true" /> Sua licença — Edição Revolution</p>
        <div className="serial">
          <code aria-label="Número de série">{ver ? licenca.serial : oculto}</code>
          <div className="serial__acoes">
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => setVer(!ver)} aria-label={ver ? 'Esconder número de série' : 'Mostrar número de série'}>
              {ver ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
            <button type="button" className="btn btn--volt btn--sm" onClick={copiar}>
              {copiado ? <><Check size={15} aria-hidden="true" /> Copiado</> : <><Copy size={15} aria-hidden="true" /> Copiar</>}
            </button>
          </div>
        </div>
        <p className={`pc ${licenca.ativada ? 'pc--on' : ''}`}>
          {licenca.ativada
            ? <><MonitorCheck size={16} aria-hidden="true" /> Ativada em 1 PC desde {dataBR(licenca.ativada_em)}</>
            : <><MonitorX size={16} aria-hidden="true" /> Ainda não ativada. O primeiro PC que usar a série fica vinculado a ela.</>}
        </p>
        <StatusPlano licenca={licenca} onRenovar={onRenovar} />
        <p className="conta-nota">{licenca.origem === 'cortesia' ? 'Liberada' : 'Comprada'} em {dataBR(licenca.criado_em)}. Não compartilhe a série: ela vale para <b>um único PC</b>. Em outro computador o launcher bloqueia a instalação.</p>
      </article>

      <article className="conta-card">
        <p className="ed__tag"><Download size={14} aria-hidden="true" /> Downloads</p>
        {arquivos.length === 0 && <p className="conta-nota">O launcher está no botão <b>Baixar o launcher</b>, no topo da página. Outros arquivos aparecem aqui quando forem liberados.</p>}
        <ul className="arquivos">
          {arquivos.map((a) => (
            <li key={a.id}>
              <div><b>{a.nome}</b><span>{[a.versao && `v${a.versao}`, a.tamanho, 'Windows'].filter(Boolean).join(' · ')}</span></div>
              <a className="btn btn--volt btn--sm" href={a.url} download rel="noopener"><Download size={15} aria-hidden="true" /> Baixar</a>
            </li>
          ))}
        </ul>
        <ol className="passos">
          <li>Clique em <b>Baixar o launcher</b> e abra o arquivo <b>PES2027-Revolution-Launcher.exe</b>. Se o Windows mostrar um aviso azul, clique em <b>Mais informações</b> e depois em <b>Executar assim mesmo</b>.</li>
          <li>Na aba <b>Instalar e atualizar</b>, escolha o disco (ele cria a pasta <b>PES2027</b>), a edição (LITE, STANDARD ou ULTRA) e cole seu número de série.</li>
          <li>O launcher ativa a licença neste PC e baixa o jogo completo. Depois é só clicar em <b>Jogar</b>. As atualizações mensais chegam pelo próprio launcher.</li>
        </ol>
      </article>
    </section>
  )
}

const nomePlano = (id: string | null) => planos.find((p) => p.id === id)?.nome ?? (id === 'cortesia' ? 'Cortesia' : 'Anual')

/** Até quando a licença recebe atualizações + botão de renovar/upgrade. */
function StatusPlano({ licenca, onRenovar }: { licenca: Licenca; onRenovar: () => void }) {
  if (!licenca.acesso_ate) {
    return <p className="plano-st plano-st--ok"><Infinito size={16} aria-hidden="true" /> <span>Atualizações sem vencimento{licenca.origem === 'cortesia' ? ' (cortesia)' : ''}.</span></p>
  }
  const fim = Date.parse(licenca.acesso_ate)
  const dias = Math.ceil((fim - Date.now()) / 86_400_000)
  const vencido = dias <= 0
  return (
    <div className={`plano-st ${vencido ? 'plano-st--vencido' : dias <= 15 ? 'plano-st--perto' : 'plano-st--ok'}`}>
      <p>
        {vencido ? <CalendarX size={16} aria-hidden="true" /> : <CalendarCheck size={16} aria-hidden="true" />}
        <span>{vencido
          ? <>Plano {nomePlano(licenca.plano)} <b>vencido em {dataBR(licenca.acesso_ate)}</b>. O jogo continua funcionando na última versão que você recebeu; renove para voltar a receber as atualizações.</>
          : <>Plano {nomePlano(licenca.plano)}: atualizações até <b>{dataBR(licenca.acesso_ate)}</b>{dias <= 15 ? ` (faltam ${dias} ${dias === 1 ? 'dia' : 'dias'})` : ''}.</>}</span>
      </p>
      <button type="button" className="btn btn--volt btn--sm" onClick={onRenovar}><RefreshCw size={15} aria-hidden="true" /> Renovar ou fazer upgrade</button>
    </div>
  )
}

function Pendente({ pedido, onAtualizar, onTrocar }: { pedido: Pedido; onAtualizar: () => void; onTrocar: () => void }) {
  const url = pedido.invoice_url && FATURA_RE.test(pedido.invoice_url) ? pedido.invoice_url : ''
  const pix = pedido.forma === 'PIX'
  return (
    <section className="conta-card conta-card--destaque">
      <p className="ed__tag"><Clock size={14} aria-hidden="true" /> Pagamento em aberto · {pix ? 'Pix' : 'Cartão'}</p>
      <h2 className="conta-h2">Plano {nomePlano(pedido.plano)} · {reais(pedido.valor_centavos)} · pedido de {dataBR(pedido.criado_em)}</h2>
      {pedido.cupom && pedido.desconto_centavos > 0 && <p className="conta-nota"><BadgePercent size={14} aria-hidden="true" /> Cupom <b>{pedido.cupom}</b> aplicado: {reais(pedido.desconto_centavos)} de desconto.</p>}
      <p className="conta-nota">{pix ? 'O Pix é confirmado em segundos depois de pago.' : 'O cartão é confirmado na hora.'} Esta página se atualiza sozinha: assim que o pagamento cair, seu plano é liberado aqui.</p>
      <div className="conta-acoes">
        {url && <a className="btn btn--volt btn--lg" href={url} target="_blank" rel="noopener noreferrer"><ExternalLink size={17} aria-hidden="true" /> {pix ? 'Abrir o Pix' : 'Pagar com cartão'}</a>}
        <button type="button" className="btn btn--ghost btn--lg" onClick={onAtualizar}><RefreshCw size={16} aria-hidden="true" /> Já paguei, atualizar</button>
        <button type="button" className="btn btn--ghost btn--lg" onClick={onTrocar}>Trocar forma de pagamento</button>
      </div>
    </section>
  )
}

type Simulacao = { bruto: number; desconto: number; total: number; percentual: number; cupom: string | null; convite: string | null; plano: string; meses: number; renovacao: boolean; acesso_ate: string }

/** Compra nova (sem licença) ou renovação/upgrade (renovacao = licença ativa da própria conta). */
function Comprar({ onCriada, conviteConta, renovacao }: { onCriada: () => void; conviteConta: string; renovacao?: Licenca }) {
  const opcoes = planosAVenda(Date.now(), !!renovacao)
  const [plano, setPlano] = useState<PlanoId>(() => {
    const v = planoEscolhido() as PlanoId
    if (opcoes.some((p) => p.id === v)) return v
    return opcoes.some((p) => p.id === 'prevenda') ? 'prevenda' : 'anual'
  })
  const [nome, setNome] = useState('')
  const [doc, setDoc] = useState('')
  const [enviando, setEnviando] = useState<'' | 'PIX' | 'CREDIT_CARD'>('')
  const [erro, setErro] = useState('')
  const [cupom, setCupom] = useState('')
  // convite: o do link (guardado no navegador) ou o que ficou na conta no cadastro; não vale na renovação
  const [convite, setConvite] = useState(() => (renovacao ? '' : conviteGuardado() || normalizarConvite(conviteConta)))
  const [sim, setSim] = useState<Simulacao | null>(null)
  const [conferindo, setConferindo] = useState(false)
  const [erroCodigo, setErroCodigo] = useState('')
  const escolhido = planos.find((p) => p.id === plano)!

  const conferir = async (cp = cupom, cv = convite, pl: string = plano) => {
    setErroCodigo('')
    setConferindo(true)
    const r = await chamarFuncao<Simulacao>('criar-cobranca', { simular: true, plano: pl, cupom: cp.trim(), convite: cv.trim() })
    setConferindo(false)
    if (!r.ok) { setSim(null); setErroCodigo(r.dados.erro ?? 'Não foi possível conferir o código.'); return false }
    setSim(r.dados)
    return true
  }
  // preço e (na renovação) o novo vencimento confirmados pelo servidor ao abrir e a cada troca de plano
  useEffect(() => { void conferir(cupom, convite, plano) }, [plano]) // eslint-disable-line react-hooks/exhaustive-deps

  const pagar = async (forma: 'PIX' | 'CREDIT_CARD') => {
    setErro('')
    const d = doc.replace(/\D/g, '')
    if (nome.trim().length < 3) { setErro('Informe seu nome completo.'); return }
    if (d.length !== 11 && d.length !== 14) { setErro('Informe um CPF ou CNPJ válido.'); return }
    if (!(await conferir())) return
    setEnviando(forma)
    const r = await chamarFuncao<{ invoiceUrl?: string }>('criar-cobranca', { plano, nome: nome.trim(), cpfCnpj: d, forma, cupom: cupom.trim(), convite: convite.trim() })
    const url = r.dados.invoiceUrl ?? ''
    if (!r.ok || !FATURA_RE.test(url)) { setEnviando(''); setErro(r.dados.erro ?? 'Não foi possível gerar a cobrança agora.'); onCriada(); return }
    setDoc('') // o CPF não fica nem na tela depois de enviado
    try { sessionStorage.removeItem('pes27_plano') } catch { /* modo privado */ }
    onCriada()
    window.location.assign(url) // fatura hospedada do ASAAS
  }

  const valido = sim && sim.plano === plano
  return (
    <section className="conta-grid" id={renovacao ? 'renovar' : 'comprar'}>
      <article className="conta-card conta-card--destaque">
        <p className="ed__tag"><ShoppingCart size={14} aria-hidden="true" /> {renovacao ? 'Renovar ou fazer upgrade' : 'Escolha o seu plano'}</p>
        <div className="escolha" role="radiogroup" aria-label="Planos">
          {opcoes.map((p) => {
            const eco = economia(p)
            return (
              <label key={p.id} className={`escolha__op${p.id === plano ? ' is-on' : ''}`}>
                <input type="radio" name="plano" value={p.id} checked={p.id === plano} onChange={() => { setPlano(p.id); setSim(null) }} />
                <span className="escolha__nome">{p.nome}{p.selo && <em>{p.selo}</em>}</span>
                <span className="escolha__det">{p.meses === 1 ? '1 mês' : `${p.meses} meses`} de atualizações{p.meses > 1 ? ` · ${porMes(p)}/mês` : ''}{eco > 0 ? ` · −${eco}%` : ''}</span>
                <b>{reais(p.centavos)}</b>
              </label>
            )
          })}
        </div>
        <p className="ed__price">
          {valido && sim.desconto > 0 && <s>{reais(sim.bruto)}</s>}
          <b>{valido ? reais(sim.total) : reais(escolhido.centavos)}</b>
          <span>{escolhido.nome} · {escolhido.meses === 1 ? '1 mês' : `${escolhido.meses} meses`} de atualizações · sem cobrança automática</span>
        </p>
        {valido && sim.desconto > 0 && <p className="conta-desconto"><BadgePercent size={15} aria-hidden="true" /> Cupom {sim.cupom}: −{sim.percentual}% ({reais(sim.desconto)})</p>}
        {renovacao && valido && (
          <p className="conta-desconto"><CalendarCheck size={15} aria-hidden="true" /> <span>Depois do pagamento, atualizações até <b>{dataBR(sim.acesso_ate)}</b>{renovacao.acesso_ate && Date.parse(renovacao.acesso_ate) > Date.now() ? ` (somado ao que falta do plano atual, que vai até ${dataBR(renovacao.acesso_ate)})` : ''}.</span></p>
        )}
        <ul className="checks">
          {renovacao
            ? <><li><Check size={16} aria-hidden="true" />A mesma série e o mesmo PC: nada muda na instalação</li>
                <li><Check size={16} aria-hidden="true" />O launcher libera as versões novas assim que o pagamento cair</li></>
            : <><li><Check size={16} aria-hidden="true" />Número de série liberado aqui assim que o pagamento for confirmado</li>
                <li><Check size={16} aria-hidden="true" />Se o plano vencer, o jogo continua na última versão recebida</li></>}
          <li><Check size={16} aria-hidden="true" />Atualizações todos os meses enquanto o plano estiver ativo</li>
          <li><Check size={16} aria-hidden="true" />Pix ou cartão de crédito na página segura do ASAAS</li>
        </ul>
      </article>
      <form className="form conta-card" onSubmit={(e) => { e.preventDefault(); pagar('PIX') }} noValidate>
        <p className="ed__tag form__wide"><Lock size={14} aria-hidden="true" /> Dados para a cobrança</p>
        <label className="form__wide">
          <span>Nome completo</span>
          <input value={nome} onChange={(e) => setNome(e.target.value)} autoComplete="name" maxLength={120} />
        </label>
        <label className="form__wide">
          <span>CPF ou CNPJ <em>(exigido pelo ASAAS para emitir a cobrança)</em></span>
          <input value={doc} onChange={(e) => setDoc(mascaraDoc(e.target.value))} inputMode="numeric" autoComplete="off" maxLength={18} />
        </label>
        <div className="codigos form__wide">
          <label>
            <span>Cupom de desconto <em>(opcional)</em></span>
            <div className="codigo">
              <input value={cupom} onChange={(e) => { setCupom(e.target.value.toUpperCase().replace(/\s/g, '').slice(0, 20)); setSim(null) }}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void conferir() } }}
                autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={20} placeholder="Código" />
              <button type="button" className="btn btn--ghost btn--sm" disabled={conferindo || !cupom.trim()} onClick={() => void conferir()}>
                {conferindo ? 'Conferindo…' : 'Aplicar'}
              </button>
            </div>
          </label>
          {!renovacao && (
            <label>
              <span>Código de convite <em>(de quem te indicou)</em></span>
              <input value={convite} onChange={(e) => { setConvite(normalizarConvite(e.target.value)); setSim(null) }}
                onBlur={() => { if (convite.length === 6 || cupom) void conferir() }}
                autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={6} placeholder="6 letras e números" />
            </label>
          )}
          {sim?.convite && !erroCodigo && <p className="conta-nota"><Check size={13} aria-hidden="true" /> Convite <b>{sim.convite}</b> confirmado.</p>}
          {erroCodigo && <Aviso tipo="erro">{erroCodigo}</Aviso>}
        </div>
        {erro && <div className="form__wide"><Aviso tipo="erro">{erro}</Aviso></div>}
        <div className="pagar form__wide">
          <button type="submit" className="btn btn--volt btn--lg" disabled={!!enviando}>
            {enviando === 'PIX' ? 'Gerando Pix…' : <><QrCode size={18} aria-hidden="true" /> Pagar com Pix</>}
          </button>
          <button type="button" className="btn btn--ghost btn--lg" disabled={!!enviando} onClick={() => pagar('CREDIT_CARD')}>
            {enviando === 'CREDIT_CARD' ? 'Abrindo…' : <><CreditCard size={18} aria-hidden="true" /> Pagar com cartão</>}
          </button>
        </div>
        <p className="conta-nota form__wide"><Lock size={13} aria-hidden="true" /> Você paga na página do ASAAS. Nome e CPF vão direto para o ASAAS e <b>não ficam guardados no nosso site</b>; dados do cartão nunca passam por aqui.</p>
      </form>
    </section>
  )
}

type Comissao = { id: string; valor_centavos: number; percentual: number; status: 'aguardando' | 'cancelada' | 'em_saque' | 'paga'; libera_em: string; criado_em: string }
type Saque = { id: string; valor_centavos: number; status: 'solicitado' | 'pago' | 'recusado'; criado_em: string; pago_em: string | null }

function Indicacoes() {
  const [codigo, setCodigo] = useState('')
  const [comissoes, setComissoes] = useState<Comissao[]>([])
  const [saques, setSaques] = useState<Saque[]>([])
  const [copiado, setCopiado] = useState('')
  const [chave, setChave] = useState('')
  const [abrirSaque, setAbrirSaque] = useState(false)
  const [msg, setMsg] = useState<{ tipo: 'ok' | 'erro'; texto: string } | null>(null)
  const [enviando, setEnviando] = useState(false)

  const carregar = useCallback(async () => {
    const [c, m, s] = await Promise.all([
      supabase.from('convites').select('codigo').maybeSingle(),
      supabase.from('comissoes').select('id, valor_centavos, percentual, status, libera_em, criado_em').order('criado_em', { ascending: false }).limit(50),
      supabase.from('saques').select('id, valor_centavos, status, criado_em, pago_em').order('criado_em', { ascending: false }).limit(10),
    ])
    setCodigo((c.data as { codigo?: string } | null)?.codigo ?? '')
    setComissoes((m.data as Comissao[]) ?? [])
    setSaques((s.data as Saque[]) ?? [])
  }, [])
  useEffect(() => { void carregar() }, [carregar])

  if (!codigo) return null
  const link = linkConvite(codigo)
  const agora = Date.now()
  const soma = (f: (c: Comissao) => boolean) => comissoes.filter(f).reduce((t, c) => t + c.valor_centavos, 0)
  const disponivel = soma((c) => c.status === 'aguardando' && Date.parse(c.libera_em) <= agora)
  const liberando = soma((c) => c.status === 'aguardando' && Date.parse(c.libera_em) > agora)
  const recebido = soma((c) => c.status === 'paga')
  const vendas = comissoes.filter((c) => c.status !== 'cancelada').length

  // extrato por mês (fuso de Brasília): saldo de comissão de cada mês, o atual primeiro
  const chaveMes = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit' }).format(new Date(iso))
  const nomeMes = (chave: string) => {
    const [a, m] = chave.split('-').map(Number)
    const n = new Date(Date.UTC(a, m - 1, 15)).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' })
    return n.charAt(0).toUpperCase() + n.slice(1)
  }
  const mesAtual = chaveMes(new Date(agora).toISOString())
  const meses = new Map<string, Comissao[]>()
  for (const c of comissoes) { const k = chaveMes(c.criado_em); meses.set(k, [...(meses.get(k) ?? []), c]) }
  const validas = (l: Comissao[]) => l.filter((c) => c.status !== 'cancelada')
  const doMes = validas(meses.get(mesAtual) ?? [])
  const saldoMes = doMes.reduce((t, c) => t + c.valor_centavos, 0)
  const nomeMesAtual = nomeMes(mesAtual).split(' ')[0].toLowerCase()
  const saqueAberto = saques.some((s) => s.status === 'solicitado')

  const copiar = async (texto: string, qual: string) => {
    try { await navigator.clipboard.writeText(texto); setCopiado(qual); setTimeout(() => setCopiado(''), 2000) } catch { /* sem permissão */ }
  }
  const textoConvite = `Bora jogar o PES 2027 Revolution! Usa meu convite ${codigo} na compra: ${link}`
  const compartilhar = async () => {
    if (navigator.share) { try { await navigator.share({ title: 'PES 2027 Revolution', text: textoConvite, url: link }) } catch { /* cancelou */ } }
    else void copiar(textoConvite, 'texto')
  }
  const sacar = async () => {
    setMsg(null); setEnviando(true)
    const r = await chamarFuncao<{ valor?: number }>('saque', { chavePix: chave.trim() })
    setEnviando(false)
    if (!r.ok) { setMsg({ tipo: 'erro', texto: r.dados.erro ?? 'Não foi possível pedir o saque.' }); return }
    setChave(''); setAbrirSaque(false)
    setMsg({ tipo: 'ok', texto: `Saque de ${reais(r.dados.valor ?? 0)} pedido. Assim que o Pix for enviado, ele aparece aqui como pago.` })
    void carregar()
  }
  const rotulo: Record<Comissao['status'], string> = { aguardando: 'liberando', cancelada: 'cancelada (estorno)', em_saque: 'em saque', paga: 'paga' }

  return (
    <section className="conta-card indica">
      <div className="indica__topo">
        <div>
          <p className="ed__tag"><Gift size={14} aria-hidden="true" /> Indique e ganhe</p>
          <h2 className="conta-h2">Ganhe 10% de cada compra feita com o seu convite</h2>
          <p className="conta-nota">Mande o link para os amigos. Quem abrir o link já chega com o seu código no checkout. A comissão entra aqui quando o pagamento é confirmado e fica disponível para saque via Pix 7 dias depois.</p>
        </div>
        <div className="indica__codigo">
          <span>Seu código</span>
          <code>{codigo}</code>
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => void copiar(codigo, 'codigo')}>
            {copiado === 'codigo' ? <><Check size={14} aria-hidden="true" /> Copiado</> : <><Copy size={14} aria-hidden="true" /> Copiar</>}
          </button>
        </div>
      </div>

      <div className="indica__link">
        <input readOnly value={link} aria-label="Seu link de convite" onFocus={(e) => e.currentTarget.select()} />
        <button type="button" className="btn btn--vio btn--sm" onClick={() => void copiar(link, 'link')}>
          {copiado === 'link' ? <><Check size={14} aria-hidden="true" /> Link copiado</> : <><Copy size={14} aria-hidden="true" /> Copiar link</>}
        </button>
        <a className="btn btn--ghost btn--sm" href={`https://wa.me/?text=${encodeURIComponent(textoConvite)}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>
        <button type="button" className="btn btn--ghost btn--sm" onClick={() => void compartilhar()}>
          {copiado === 'texto' ? <><Check size={14} aria-hidden="true" /> Texto copiado</> : <><Share2 size={14} aria-hidden="true" /> Compartilhar</>}
        </button>
      </div>

      <div className="indica__mes">
        <div>
          <span>Comissão de {nomeMesAtual}</span>
          <b>{reais(saldoMes)}</b>
        </div>
        <p>{doMes.length === 1 ? '1 venda indicada' : `${doMes.length} vendas indicadas`} este mês · {vendas} no total</p>
      </div>

      <dl className="indica__numeros">
        <div><dt><Users size={14} aria-hidden="true" /> Vendas no total</dt><dd>{vendas}</dd></div>
        <div><dt><Clock size={14} aria-hidden="true" /> Liberando (7 dias)</dt><dd>{reais(liberando)}</dd></div>
        <div className="indica__disp"><dt><Wallet size={14} aria-hidden="true" /> Disponível</dt><dd>{reais(disponivel)}</dd></div>
        <div><dt><Check size={14} aria-hidden="true" /> Já recebido</dt><dd>{reais(recebido)}</dd></div>
      </dl>

      {saqueAberto && <Aviso>Seu saque de {reais(saques.find((s) => s.status === 'solicitado')!.valor_centavos)} está em andamento. Assim que o Pix for enviado, ele aparece aqui como pago.</Aviso>}
      {msg && <Aviso tipo={msg.tipo}>{msg.texto}</Aviso>}
      {!saqueAberto && disponivel > 0 && !abrirSaque && (
        <button type="button" className="btn btn--volt btn--sm" onClick={() => setAbrirSaque(true)}><Wallet size={15} aria-hidden="true" /> Sacar {reais(disponivel)} via Pix</button>
      )}
      {abrirSaque && (
        <form className="indica__saque" onSubmit={(e) => { e.preventDefault(); void sacar() }} noValidate>
          <label>
            <span>Sua chave Pix <em>(CPF, e-mail, celular ou chave aleatória)</em></span>
            <input value={chave} onChange={(e) => setChave(e.target.value.slice(0, 140))} autoComplete="off" maxLength={140} />
          </label>
          <div className="conta-acoes">
            <button type="submit" className="btn btn--volt btn--sm" disabled={enviando || chave.trim().length < 5}>{enviando ? 'Enviando…' : `Pedir saque de ${reais(disponivel)}`}</button>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => setAbrirSaque(false)}>Cancelar</button>
          </div>
          <p className="conta-nota"><Lock size={12} aria-hidden="true" /> A chave fica guardada só até o Pix ser enviado e depois é apagada.</p>
        </form>
      )}

      {comissoes.length === 0 && <p className="conta-nota">Nenhuma venda indicada ainda. Mande seu link: cada compra feita com ele rende 10% do valor pago para você.</p>}
      {[...meses.entries()].map(([mes, lista]) => (
        <div key={mes} className="indica__bloco">
          <h3 className="indica__titulo-mes">
            <span>{nomeMes(mes)}</span>
            <span>{validas(lista).length} {validas(lista).length === 1 ? 'venda' : 'vendas'} · <b>{reais(validas(lista).reduce((t, c) => t + c.valor_centavos, 0))}</b></span>
          </h3>
        <ul className="indica__lista">
          {lista.map((c) => (
            <li key={c.id} className={`st-${c.status}`}>
              <span>{dataBR(c.criado_em)}</span>
              <span>Venda indicada · {c.percentual}%</span>
              <b>{reais(c.valor_centavos)}</b>
              <em>{c.status === 'aguardando' && Date.parse(c.libera_em) <= agora ? 'disponível' : c.status === 'aguardando' ? `libera em ${dataBR(c.libera_em)}` : rotulo[c.status]}</em>
            </li>
          ))}
        </ul>
        </div>
      ))}
    </section>
  )
}

function Seguranca({ email }: { email: string }) {
  const [msg, setMsg] = useState('')
  const trocarSenha = async () => {
    await supabase.auth.resetPasswordForEmail(email, { redirectTo: urlAbsoluta('/nova-senha') })
    setMsg('Enviamos um link para criar uma nova senha no seu e-mail.')
  }
  const sairTudo = async () => {
    await supabase.auth.signOut({ scope: 'global' })
    irPara('/entrar')
  }
  return (
    <section className="conta-card conta-seg">
      <p className="ed__tag"><Lock size={14} aria-hidden="true" /> Segurança da conta</p>
      <div className="conta-acoes">
        <button type="button" className="btn btn--ghost btn--sm" onClick={trocarSenha}>Trocar senha</button>
        <button type="button" className="btn btn--ghost btn--sm" onClick={sairTudo}>Sair de todos os dispositivos</button>
      </div>
      {msg && <Aviso tipo="ok">{msg}</Aviso>}
    </section>
  )
}

function Sair() {
  return (
    <button type="button" className="btn btn--ghost btn--sm" onClick={async () => { await supabase.auth.signOut(); irPara('/') }}>
      <LogOut size={15} aria-hidden="true" /> Sair
    </button>
  )
}
