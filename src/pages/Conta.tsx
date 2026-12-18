import { useCallback, useEffect, useState } from 'react'
import { Check, Clock, Copy, CreditCard, QrCode, Download, ExternalLink, Eye, EyeOff, KeyRound, Lock, LogOut, MonitorCheck, MonitorX, RefreshCw, ShoppingCart } from 'lucide-react'
import { chamarFuncao, supabase, useSessao } from '../lib/supabase'
import { irPara, urlAbsoluta } from '../lib/rota'
import { site } from '../config/site'
import { Aviso, LayoutConta } from './Layout'

type Licenca = { id: string; serial: string; status: 'ativa' | 'revogada'; ativada: boolean; ativada_em: string | null; criado_em: string }
type Pedido = { id: string; status: string; forma: 'PIX' | 'CREDIT_CARD'; valor_centavos: number; invoice_url: string | null; expira_em: string | null; criado_em: string; pago_em: string | null }
type Arquivo = { id: string; nome: string; versao: string | null; tamanho: string | null; url: string }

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
  // volta do ASAAS: ?pagamento=ok (só aviso; quem libera a licença é o webhook)
  const [retorno] = useState(() => new URLSearchParams(window.location.search).get('pagamento'))

  useEffect(() => { if (sessao === null) irPara('/entrar') }, [sessao])
  useEffect(() => { if (retorno) window.history.replaceState({}, '', window.location.pathname) }, [retorno])

  const carregar = useCallback(async () => {
    const [l, p, a] = await Promise.all([
      supabase.from('licencas').select('id, serial, status, ativada, ativada_em, criado_em').order('criado_em', { ascending: false }),
      supabase.from('pedidos').select('id, status, forma, valor_centavos, invoice_url, expira_em, criado_em, pago_em').order('criado_em', { ascending: false }).limit(1),
      supabase.from('downloads').select('id, nome, versao, tamanho, url').order('ordem'),
    ])
    if (l.error || p.error) setErro('Não foi possível carregar seus dados. Atualize a página.')
    setLicencas((l.data as Licenca[]) ?? [])
    setPedido(((p.data as Pedido[]) ?? [])[0] ?? null)
    setArquivos(((a.data as Arquivo[]) ?? []).filter((x) => /^https:\/\//.test(x.url)))
    setCarregado(true)
  }, [])

  useEffect(() => { if (sessao) carregar() }, [sessao, carregar])

  const ativa = licencas.find((l) => l.status === 'ativa')
  const [trocar, setTrocar] = useState(false)
  const pendente = !trocar && !ativa && pedido?.status === 'pendente' && !!pedido.invoice_url && !!pedido.expira_em && Date.parse(pedido.expira_em) > Date.now()
  const aguardando = !ativa && retorno === 'ok'

  // pagamento pendente: confere sozinho a cada 15 s enquanto a aba está visível
  useEffect(() => {
    if (!pendente && !aguardando) return
    const t = setInterval(() => { if (document.visibilityState === 'visible') carregar() }, 15_000)
    return () => clearInterval(t)
  }, [pendente, aguardando, carregar])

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
      {aguardando && carregado && <Aviso tipo="ok">Pagamento recebido. Estamos liberando sua licença: esta página se atualiza sozinha em instantes.</Aviso>}
      {retorno === 'cancelado' && !ativa && <Aviso>Pagamento não concluído. Você pode tentar de novo quando quiser.</Aviso>}
      {!carregado && <p className="conta-carregando">Carregando sua conta…</p>}

      {carregado && ativa && <CartaoLicenca licenca={ativa} arquivos={arquivos} />}
      {carregado && !ativa && licencas.some((l) => l.status === 'revogada') && (
        <Aviso tipo="erro">Sua licença foi revogada (estorno ou contestação do pagamento). Fale com o suporte se isso for um engano.</Aviso>
      )}
      {carregado && pendente && pedido && <Pendente pedido={pedido} onAtualizar={carregar} onTrocar={() => setTrocar(true)} />}
      {carregado && !ativa && !pendente && <Comprar onCriada={carregar} />}

      <Seguranca email={sessao.user.email ?? ''} />
    </LayoutConta>
  )
}

function CartaoLicenca({ licenca, arquivos }: { licenca: Licenca; arquivos: Arquivo[] }) {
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
        <p className="conta-nota">Comprada em {dataBR(licenca.criado_em)}. Não compartilhe a série: ela vale para <b>um único PC</b>. Em outro computador o launcher bloqueia a instalação.</p>
      </article>

      <article className="conta-card">
        <p className="ed__tag"><Download size={14} aria-hidden="true" /> Downloads</p>
        {arquivos.length === 0 && <p className="conta-nota">Os arquivos aparecem aqui assim que forem liberados.</p>}
        <ul className="arquivos">
          {arquivos.map((a) => (
            <li key={a.id}>
              <div><b>{a.nome}</b><span>{[a.versao && `v${a.versao}`, a.tamanho, 'Windows'].filter(Boolean).join(' · ')}</span></div>
              <a className="btn btn--volt btn--sm" href={a.url} download rel="noopener"><Download size={15} aria-hidden="true" /> Baixar</a>
            </li>
          ))}
        </ul>
        <ol className="passos">
          <li>Baixe e abra o launcher.</li>
          <li>Na aba <b>Instalador</b>, escolha a pasta do Football Life 2026 e cole seu número de série.</li>
          <li>O launcher ativa a licença neste PC, baixa e instala o patch. Depois é só ir em <b>Play</b>.</li>
        </ol>
      </article>
    </section>
  )
}

function Pendente({ pedido, onAtualizar, onTrocar }: { pedido: Pedido; onAtualizar: () => void; onTrocar: () => void }) {
  const url = pedido.invoice_url && FATURA_RE.test(pedido.invoice_url) ? pedido.invoice_url : ''
  const pix = pedido.forma === 'PIX'
  return (
    <section className="conta-card conta-card--destaque">
      <p className="ed__tag"><Clock size={14} aria-hidden="true" /> Pagamento em aberto · {pix ? 'Pix' : 'Cartão'}</p>
      <h2 className="conta-h2">Pedido de {reais(pedido.valor_centavos)} criado em {dataBR(pedido.criado_em)}</h2>
      <p className="conta-nota">{pix ? 'O Pix é confirmado em segundos depois de pago.' : 'O cartão é confirmado na hora.'} Esta página se atualiza sozinha: assim que o pagamento cair, sua série e o launcher aparecem aqui.</p>
      <div className="conta-acoes">
        {url && <a className="btn btn--volt btn--lg" href={url} target="_blank" rel="noopener noreferrer"><ExternalLink size={17} aria-hidden="true" /> {pix ? 'Abrir o Pix' : 'Pagar com cartão'}</a>}
        <button type="button" className="btn btn--ghost btn--lg" onClick={onAtualizar}><RefreshCw size={16} aria-hidden="true" /> Já paguei, atualizar</button>
        <button type="button" className="btn btn--ghost btn--lg" onClick={onTrocar}>Trocar forma de pagamento</button>
      </div>
    </section>
  )
}

function Comprar({ onCriada }: { onCriada: () => void }) {
  const [nome, setNome] = useState('')
  const [doc, setDoc] = useState('')
  const [enviando, setEnviando] = useState<'' | 'PIX' | 'CREDIT_CARD'>('')
  const [erro, setErro] = useState('')

  const pagar = async (forma: 'PIX' | 'CREDIT_CARD') => {
    setErro('')
    const d = doc.replace(/\D/g, '')
    if (nome.trim().length < 3) { setErro('Informe seu nome completo.'); return }
    if (d.length !== 11 && d.length !== 14) { setErro('Informe um CPF ou CNPJ válido.'); return }
    setEnviando(forma)
    const r = await chamarFuncao<{ invoiceUrl?: string }>('criar-cobranca', { nome: nome.trim(), cpfCnpj: d, forma })
    const url = r.dados.invoiceUrl ?? ''
    if (!r.ok || !FATURA_RE.test(url)) { setEnviando(''); setErro(r.dados.erro ?? 'Não foi possível gerar a cobrança agora.'); onCriada(); return }
    setDoc('') // o CPF não fica nem na tela depois de enviado
    onCriada()
    window.location.assign(url) // fatura hospedada do ASAAS
  }

  return (
    <section className="conta-grid">
      <article className="conta-card conta-card--destaque">
        <p className="ed__tag"><ShoppingCart size={14} aria-hidden="true" /> Pré-venda — Edição Revolution</p>
        <p className="ed__price">
          {site.priceFrom && <s>{site.priceFrom}</s>}
          <b>{site.price}</b>
          <span>pagamento único · licença para 1 PC</span>
        </p>
        <ul className="checks">
          <li><Check size={16} aria-hidden="true" />Número de série liberado aqui assim que o pagamento for confirmado</li>
          <li><Check size={16} aria-hidden="true" />Launcher com instalação, atualização e desinstalação</li>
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
