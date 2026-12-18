import { useEffect, useRef } from 'react'

// Cloudflare Turnstile (anti-bot). Ligado quando VITE_TURNSTILE_SITE_KEY existe.
// A chave SECRETA do Turnstile fica só no painel do Supabase (Auth > Bot and Abuse Protection).
export const turnstileKey = import.meta.env.VITE_TURNSTILE_SITE_KEY ?? ''

type TS = {
  render: (el: HTMLElement, o: Record<string, unknown>) => string
  reset: (id?: string) => void
  remove: (id: string) => void
}
declare global { interface Window { turnstile?: TS } }

let carregando: Promise<void> | null = null
const carregar = () => {
  if (window.turnstile) return Promise.resolve()
  carregando ??= new Promise<void>((ok, erro) => {
    const s = document.createElement('script')
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    s.async = true
    s.onload = () => ok()
    s.onerror = () => erro(new Error('turnstile'))
    document.head.appendChild(s)
  })
  return carregando
}

/** Widget anti-bot. `chave` muda para forçar um desafio novo depois de cada tentativa. */
export function Turnstile({ onToken, chave }: { onToken: (t: string) => void; chave: number }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!turnstileKey || !ref.current) return
    let id = ''
    let vivo = true
    onToken('')
    carregar().then(() => {
      if (!vivo || !ref.current || !window.turnstile) return
      id = window.turnstile.render(ref.current, {
        sitekey: turnstileKey,
        theme: 'dark',
        language: 'pt-br',
        callback: (t: string) => onToken(t),
        'expired-callback': () => onToken(''),
        'error-callback': () => onToken(''),
      })
    }).catch(() => onToken(''))
    return () => { vivo = false; if (id && window.turnstile) window.turnstile.remove(id) }
  }, [chave, onToken])
  if (!turnstileKey) return null
  return <div ref={ref} className="ts" />
}
