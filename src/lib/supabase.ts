import { createClient, type Session } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'

// URL do projeto + chave ANON: públicas por natureza. Quem protege os dados é o RLS do banco.
// A service_role NUNCA entra aqui (o build bloqueia VITE_* com cara de segredo).
const url = import.meta.env.VITE_SUPABASE_URL ?? ''
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY ?? ''

export const supabaseOk = Boolean(url && anon)

export const supabase = createClient(url || 'https://invalido.supabase.co', anon || 'x', {
  auth: {
    flowType: 'pkce', // o código volta na query (?code=) e só troca por sessão com o verificador local
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
})

/** Sessão atual (null = deslogado, undefined = carregando). */
export function useSessao() {
  const [sessao, setSessao] = useState<Session | null | undefined>(undefined)
  useEffect(() => {
    if (!supabaseOk) { setSessao(null); return }
    supabase.auth.getSession().then(({ data }) => setSessao(data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSessao(s))
    return () => data.subscription.unsubscribe()
  }, [])
  return sessao
}

/** Chama uma Edge Function com o token do usuário. Devolve { ok, dados } sem lançar. */
export async function chamarFuncao<T>(nome: string, corpo: unknown): Promise<{ ok: boolean; status: number; dados: T & { erro?: string } }> {
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  try {
    const r = await fetch(`${url}/functions/v1/${nome}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: anon,
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(corpo),
    })
    const dados = (await r.json().catch(() => ({}))) as T & { erro?: string }
    return { ok: r.ok, status: r.status, dados }
  } catch {
    return { ok: false, status: 0, dados: { erro: 'Sem conexão. Verifique sua internet.' } as T & { erro?: string } }
  }
}
