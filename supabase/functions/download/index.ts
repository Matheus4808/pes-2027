// POST /functions/v1/download   (chamado pelo LAUNCHER; deploy com --no-verify-jwt)
//
// { acao: "canal" }
//    -> devolve o canal.json do bucket (versão atual, notas, launcher). Não exige série.
// { acao: "links", serial, hwid, chaves: ["v/1.0.0/lite.tsv.gz", "packs/1.0.0-base-0000.7z", ...] }
//    -> confere a licença (mesma regra do /ativar: série ativa e presa a este PC) e devolve URLs
//       assinadas do R2, válidas por 6 h, só para chaves em "v/", "packs/" e "launcher/".
//
// O bucket (pes2027-release) é PRIVADO: sem este passo ninguém baixa nada.
// Segredos: R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_ENDPOINT, R2_BUCKET (+ HWID_PEPPER já existente).
import { AwsClient } from 'npm:aws4fetch@1.0.20'
import { admin, env, falha, hmacHex, ipDe, json, lerJson, SERIAL_RE } from '../_shared/comum.ts'

type Corpo = { acao?: unknown; serial?: unknown; hwid?: unknown; chaves?: unknown }

const VALIDADE_S = 6 * 3600
const MAX_CHAVES = 600
const CHAVE_RE = /^(v\/[0-9.]+\/[A-Za-z0-9_.-]+|packs\/[A-Za-z0-9_.-]+\.7z|launcher\/[A-Za-z0-9_.-]+)$/
const LIMITE_IP = 60   // pedidos por IP a cada 15 min (o launcher pede em lotes)

let _r2: AwsClient | null = null
const r2 = () => (_r2 ??= new AwsClient({
  accessKeyId: env('R2_ACCESS_KEY_ID'), secretAccessKey: env('R2_SECRET_ACCESS_KEY'), service: 's3', region: 'auto',
}))
const urlObjeto = (chave: string) =>
  `${env('R2_ENDPOINT').replace(/\/+$/, '')}/${env('R2_BUCKET')}/${chave.split('/').map(encodeURIComponent).join('/')}`

const assinar = async (chave: string) => {
  const u = new URL(urlObjeto(chave))
  u.searchParams.set('X-Amz-Expires', String(VALIDADE_S))
  const r = await r2().sign(new Request(u.toString(), { method: 'GET' }), { aws: { signQuery: true } })
  return r.url
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return falha('Método não permitido.', 405)
  const db = admin()
  try {
    const b = await lerJson<Corpo>(req, 64_000)
    const acao = typeof b?.acao === 'string' ? b.acao : ''

    if (acao === 'canal') {
      const r = await r2().fetch(urlObjeto('canal.json'))
      if (!r.ok) return falha('Nenhuma versão publicada ainda.', 404)
      return new Response(await r.text(), { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } })
    }
    if (acao !== 'links') return falha('Pedido inválido.', 400)

    const ipHash = (await hmacHex(env('HWID_PEPPER'), 'ip:' + ipDe(req))).slice(0, 32)
    const desde15 = new Date(Date.now() - 15 * 60_000).toISOString()
    const { count: nIp } = await db.from('tentativas_ativacao').select('id', { count: 'exact', head: true })
      .eq('ip_hash', ipHash).gte('criado_em', desde15)
    if ((nIp ?? 0) >= LIMITE_IP) return falha('Muitos pedidos. Aguarde alguns minutos.', 429, { 'Retry-After': '300' })

    const serial = typeof b?.serial === 'string' ? b.serial.trim().toUpperCase() : ''
    const hwid = typeof b?.hwid === 'string' ? b.hwid.trim().toLowerCase() : ''
    const chaves = Array.isArray(b?.chaves) ? b!.chaves.filter((c): c is string => typeof c === 'string') : []
    if (!SERIAL_RE.test(serial) || !/^[0-9a-f]{64}$/.test(hwid) || chaves.length === 0 || chaves.length > MAX_CHAVES
        || !chaves.every((c) => CHAVE_RE.test(c))) {
      await db.from('tentativas_ativacao').insert({ ip_hash: ipHash, serial: null, resultado: 'download_formato' })
      return falha('Pedido inválido.', 400)
    }

    const hwidHash = await hmacHex(env('HWID_PEPPER'), 'hwid:' + hwid)
    const { data: r, error } = await db.rpc('ativar_licenca', { p_serial: serial, p_hwid_hash: hwidHash })
    if (error) throw error
    await db.from('tentativas_ativacao').insert({ ip_hash: ipHash, serial, resultado: 'download_' + String(r) })
    if (r === 'outro_pc') return json({ ok: false, resultado: 'outro_pc', erro: 'Este número de série está ativado em outro PC.' }, 409)
    if (r !== 'ok' && r !== 'ativada') return falha('Número de série inválido.', 403)

    const links: Record<string, string> = {}
    for (const c of chaves) links[c] = await assinar(c)
    return json({ ok: true, validade_s: VALIDADE_S, links })
  } catch (e) {
    console.error('download', e instanceof Error ? e.message : e)
    return falha('Servidor de download indisponível. Tente de novo em alguns minutos.', 503)
  }
})
