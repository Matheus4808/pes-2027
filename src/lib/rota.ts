import { useEffect, useState } from 'react'

// Roteador mínimo (sem dependência): o site é uma SPA no GitHub Pages em /<repo>/.
// O 404.html (cópia do index) faz /pes-2027/conta abrir o app; aqui só lemos o caminho.
const BASE = import.meta.env.BASE_URL.replace(/\/$/, '')

export type Rota = '/' | '/entrar' | '/conta' | '/nova-senha'
const ROTAS: Rota[] = ['/', '/entrar', '/conta', '/nova-senha']

export const rotaAtual = (): Rota => {
  let p = window.location.pathname
  if (BASE && p.startsWith(BASE)) p = p.slice(BASE.length)
  p = '/' + p.replace(/^\/+|\/+$/g, '')
  return (ROTAS as string[]).includes(p) ? (p as Rota) : '/'
}

export const urlDe = (r: Rota) => `${BASE}${r === '/' ? '/' : r}`
export const urlAbsoluta = (r: Rota) => `${window.location.origin}${urlDe(r)}`

export function irPara(r: Rota, hash = '') {
  window.history.pushState({}, '', urlDe(r) + (hash ? `#${hash}` : ''))
  window.dispatchEvent(new PopStateEvent('popstate'))
  if (!hash) window.scrollTo({ top: 0 })
}

export function useRota() {
  const [rota, setRota] = useState<Rota>(rotaAtual)
  useEffect(() => {
    const f = () => setRota(rotaAtual())
    window.addEventListener('popstate', f)
    return () => window.removeEventListener('popstate', f)
  }, [])
  return rota
}
