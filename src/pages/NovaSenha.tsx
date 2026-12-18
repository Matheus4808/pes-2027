import { useState, type FormEvent } from 'react'
import { ArrowRight } from 'lucide-react'
import { supabase, useSessao } from '../lib/supabase'
import { irPara } from '../lib/rota'
import { problemaSenha } from './Entrar'
import { Aviso, LayoutConta } from './Layout'

/** Destino do link "esqueci minha senha" (o Supabase troca o ?code= por uma sessão de recuperação). */
export function NovaSenha() {
  const sessao = useSessao()
  const [senha, setSenha] = useState('')
  const [senha2, setSenha2] = useState('')
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  const salvar = async (e: FormEvent) => {
    e.preventDefault()
    setErro('')
    const p = problemaSenha(senha, sessao?.user.email ?? '')
    if (p) { setErro(p); return }
    if (senha !== senha2) { setErro('As senhas não são iguais.'); return }
    setEnviando(true)
    const { error } = await supabase.auth.updateUser({ password: senha })
    setEnviando(false)
    if (error) { setErro('Não foi possível trocar a senha. Peça um link novo e tente de novo.'); return }
    // derruba as outras sessões abertas com a senha antiga
    await supabase.auth.signOut({ scope: 'others' })
    irPara('/conta')
  }

  return (
    <LayoutConta>
      <section className="auth">
        <p className="kicker">Área do cliente</p>
        <h1>Criar nova senha</h1>
        {sessao === undefined && <Aviso>Conferindo o link…</Aviso>}
        {sessao === null && (
          <>
            <Aviso tipo="erro">Este link expirou ou já foi usado. Peça um novo em “Esqueci minha senha”.</Aviso>
            <button type="button" className="btn btn--ghost btn--block" onClick={() => irPara('/entrar')}>Ir para o login</button>
          </>
        )}
        {sessao && (
          <form className="form auth__form" onSubmit={salvar} noValidate>
            <label className="form__wide">
              <span>Nova senha <em>(10+ caracteres, letras e números)</em></span>
              <input type="password" value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete="new-password" maxLength={72} />
            </label>
            <label className="form__wide">
              <span>Repita a nova senha</span>
              <input type="password" value={senha2} onChange={(e) => setSenha2(e.target.value)} autoComplete="new-password" maxLength={72} />
            </label>
            {erro && <div className="form__wide"><Aviso tipo="erro">{erro}</Aviso></div>}
            <button className="btn btn--volt btn--block btn--lg form__wide" disabled={enviando}>
              {enviando ? 'Salvando…' : <>Salvar nova senha <ArrowRight size={18} aria-hidden="true" /></>}
            </button>
          </form>
        )}
      </section>
    </LayoutConta>
  )
}
