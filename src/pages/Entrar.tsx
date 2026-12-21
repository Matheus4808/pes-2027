import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { ArrowRight, Eye, EyeOff, LogIn, Mail, UserPlus } from 'lucide-react'
import { supabase, supabaseOk, useSessao } from '../lib/supabase'
import { irPara, urlAbsoluta } from '../lib/rota'
import { conviteGuardado } from '../lib/convite'
import { Turnstile, turnstileKey } from '../components/Turnstile'
import { Aviso, LayoutConta } from './Layout'

type Modo = 'entrar' | 'criar' | 'esqueci'

const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,}$/i
const FRACAS = ['1234567890', '12345678910', 'senha12345', 'password12', 'qwerty1234', 'pes2027rev', 'abcdef1234']

/** Política de senha: 10+ caracteres, letra e número, não pode ser óbvia nem conter o e-mail. */
export function problemaSenha(s: string, email = ''): string {
  if (s.length < 10) return 'A senha precisa de pelo menos 10 caracteres.'
  if (s.length > 72) return 'A senha pode ter no máximo 72 caracteres.'
  if (!/[a-zA-Z]/.test(s) || !/\d/.test(s)) return 'Use letras e números na senha.'
  if (/^(.)\1+$/.test(s) || FRACAS.includes(s.toLowerCase())) return 'Essa senha é fácil demais. Escolha outra.'
  const usuario = email.split('@')[0]?.toLowerCase()
  if (usuario && usuario.length >= 4 && s.toLowerCase().includes(usuario)) return 'A senha não pode conter seu e-mail.'
  return ''
}

/** Mensagens genéricas: não revelam se um e-mail existe ou não (anti-enumeração). */
function traduzir(msg: string, status?: number): string {
  const m = msg.toLowerCase()
  if (status === 429 || m.includes('rate limit') || m.includes('too many')) return 'Muitas tentativas. Aguarde alguns minutos e tente de novo.'
  if (m.includes('captcha')) return 'Confirme que você não é um robô e tente de novo.'
  if (m.includes('email not confirmed')) return 'Confirme seu e-mail pelo link que enviamos antes de entrar.'
  if (m.includes('invalid login') || m.includes('invalid credentials')) return 'E-mail ou senha incorretos.'
  if (m.includes('weak') || m.includes('pwned') || m.includes('password')) return 'Essa senha não foi aceita. Escolha uma senha mais forte.'
  return 'Não foi possível concluir agora. Tente de novo em instantes.'
}

export function Entrar() {
  const sessao = useSessao()
  const [modo, setModo] = useState<Modo>('entrar')
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [senha2, setSenha2] = useState('')
  const [aceite, setAceite] = useState(false)
  const [ver, setVer] = useState(false)
  const [captcha, setCaptcha] = useState('')
  const [rodada, setRodada] = useState(0)
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')
  const [ok, setOk] = useState('')
  const [falhas, setFalhas] = useState(0)
  const [bloqueadoAte, setBloqueadoAte] = useState(0)
  const [isca, setIsca] = useState('') // honeypot: humano não vê este campo

  useEffect(() => { if (sessao) irPara('/conta') }, [sessao])
  useEffect(() => { setErro(''); setOk('') }, [modo])
  const onToken = useCallback((t: string) => setCaptcha(t), [])

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    setErro(''); setOk('')
    if (isca) return
    if (Date.now() < bloqueadoAte) { setErro('Muitas tentativas. Aguarde um minuto.'); return }
    const em = email.trim().toLowerCase()
    if (!EMAIL_RE.test(em)) { setErro('Informe um e-mail válido.'); return }
    if (turnstileKey && !captcha) { setErro('Confirme que você não é um robô.'); return }
    const captchaToken = captcha || undefined

    setEnviando(true)
    try {
      if (modo === 'entrar') {
        const { error } = await supabase.auth.signInWithPassword({ email: em, password: senha, options: { captchaToken } })
        if (error) {
          const n = falhas + 1
          setFalhas(n)
          if (n >= 5) { setBloqueadoAte(Date.now() + 60_000); setFalhas(0) }
          throw error
        }
        irPara('/conta')
      } else if (modo === 'criar') {
        const n = nome.trim().replace(/\s+/g, ' ')
        if (n.length < 3 || n.length > 120) throw new Error('nome')
        const p = problemaSenha(senha, em)
        if (p) { setErro(p); return }
        if (senha !== senha2) { setErro('As senhas não são iguais.'); return }
        if (!aceite) { setErro('Para criar a conta, aceite as condições.'); return }
        const { error } = await supabase.auth.signUp({
          email: em,
          password: senha,
          options: { emailRedirectTo: urlAbsoluta('/conta'), data: { nome: n, ...(conviteGuardado() ? { convite: conviteGuardado() } : {}) }, captchaToken },
        })
        if (error) throw error
        setOk('Pronto! Se este e-mail ainda não tinha conta, enviamos um link de confirmação. Abra o e-mail e clique no link para ativar.')
        setSenha(''); setSenha2('')
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(em, { redirectTo: urlAbsoluta('/nova-senha'), captchaToken })
        if (error) throw error
        setOk('Se existir uma conta com este e-mail, você vai receber o link para criar uma nova senha.')
      }
    } catch (x) {
      const err = x as { message?: string; status?: number }
      setErro(err.message === 'nome' ? 'Informe seu nome completo.' : traduzir(err.message ?? '', err.status))
    } finally {
      setEnviando(false)
      setRodada((r) => r + 1) // token do Turnstile é de uso único
    }
  }

  const titulo = modo === 'entrar' ? 'Entrar na sua conta' : modo === 'criar' ? 'Criar conta' : 'Recuperar senha'

  return (
    <LayoutConta>
      <section className="auth" aria-labelledby="auth-t">
        <p className="kicker">Área do cliente</p>
        <h1 id="auth-t">{titulo}</h1>

        {modo !== 'esqueci' && (
          <div className="auth__tabs" role="tablist" aria-label="Escolha">
            <button type="button" role="tab" aria-selected={modo === 'entrar'} className={modo === 'entrar' ? 'is-on' : ''} onClick={() => setModo('entrar')}>
              <LogIn size={15} aria-hidden="true" /> Entrar
            </button>
            <button type="button" role="tab" aria-selected={modo === 'criar'} className={modo === 'criar' ? 'is-on' : ''} onClick={() => setModo('criar')}>
              <UserPlus size={15} aria-hidden="true" /> Criar conta
            </button>
          </div>
        )}

        {!supabaseOk && <Aviso tipo="erro">O login ainda não foi configurado neste site.</Aviso>}

        <form className="form auth__form" onSubmit={enviar} noValidate>
          {modo === 'criar' && (
            <label className="form__wide">
              <span>Nome completo</span>
              <input value={nome} onChange={(e) => setNome(e.target.value)} autoComplete="name" maxLength={120} required />
            </label>
          )}
          <label className="form__wide">
            <span>E-mail</span>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" inputMode="email" maxLength={254} required />
          </label>
          {modo !== 'esqueci' && (
            <label className="form__wide">
              <span>Senha {modo === 'criar' && <em>(10+ caracteres, letras e números)</em>}</span>
              <span className="senha">
                <input type={ver ? 'text' : 'password'} value={senha} onChange={(e) => setSenha(e.target.value)}
                  autoComplete={modo === 'criar' ? 'new-password' : 'current-password'} maxLength={72} required />
                <button type="button" onClick={() => setVer(!ver)} aria-label={ver ? 'Esconder senha' : 'Mostrar senha'}>
                  {ver ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </span>
            </label>
          )}
          {modo === 'criar' && (
            <>
              <label className="form__wide">
                <span>Repita a senha</span>
                <input type={ver ? 'text' : 'password'} value={senha2} onChange={(e) => setSenha2(e.target.value)} autoComplete="new-password" maxLength={72} required />
              </label>
              <label className="check form__wide">
                <input type="checkbox" checked={aceite} onChange={(e) => setAceite(e.target.checked)} />
                <span>Entendo que cada licença vale para <b>1 PC</b> e que o PES 2027 Revolution é um mod de fã, não oficial, que exige o Football Life 2026 instalado.</span>
              </label>
            </>
          )}
          <label className="isca" aria-hidden="true">
            Site <input tabIndex={-1} autoComplete="off" value={isca} onChange={(e) => setIsca(e.target.value)} />
          </label>

          <div className="form__wide"><Turnstile onToken={onToken} chave={rodada} /></div>

          {erro && <div className="form__wide"><Aviso tipo="erro">{erro}</Aviso></div>}
          {ok && <div className="form__wide"><Aviso tipo="ok">{ok}</Aviso></div>}

          <button className="btn btn--volt btn--block btn--lg form__wide" disabled={enviando || !supabaseOk}>
            {enviando ? 'Aguarde…' : modo === 'entrar' ? <>Entrar <ArrowRight size={18} aria-hidden="true" /></> : modo === 'criar' ? <>Criar minha conta <ArrowRight size={18} aria-hidden="true" /></> : <>Enviar link <Mail size={18} aria-hidden="true" /></>}
          </button>
        </form>

        <p className="auth__alt">
          {modo === 'esqueci'
            ? <button type="button" onClick={() => setModo('entrar')}>Voltar para o login</button>
            : <button type="button" onClick={() => setModo('esqueci')}>Esqueci minha senha</button>}
        </p>
      </section>
    </LayoutConta>
  )
}
