// Link de convite: https://pes2027.online/?convite=K7M2QX
// O código fica guardado neste navegador por 60 dias e preenche o checkout sozinho
// (o amigo não precisa lembrar de digitar). Quem decide se o código vale é o servidor.
const CHAVE = 'pes2027.convite'
const VALIDADE = 60 * 86_400_000
const RE = /^[0-9A-HJKMNP-TV-Z]{6}$/

export const normalizarConvite = (v: string) =>
  v.toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1').slice(0, 6)

/** Lê ?convite= da URL (uma vez, ao abrir o site), guarda e limpa a URL. */
export function capturarConvite() {
  const url = new URL(window.location.href)
  const bruto = url.searchParams.get('convite') ?? url.searchParams.get('ref')
  if (bruto == null) return
  const c = normalizarConvite(bruto)
  if (RE.test(c)) {
    try { localStorage.setItem(CHAVE, JSON.stringify({ c, t: Date.now() })) } catch { /* modo privado */ }
  }
  url.searchParams.delete('convite'); url.searchParams.delete('ref')
  window.history.replaceState({}, '', url.pathname + url.search + url.hash)
}

/** Código guardado (ou '' se não houver ou já venceu). */
export function conviteGuardado(): string {
  try {
    const v = JSON.parse(localStorage.getItem(CHAVE) ?? 'null') as { c?: string; t?: number } | null
    if (v?.c && RE.test(v.c) && v.t && Date.now() - v.t < VALIDADE) return v.c
  } catch { /* ignora */ }
  return ''
}

export const linkConvite = (codigo: string) => `${window.location.origin}/?convite=${codigo}`
