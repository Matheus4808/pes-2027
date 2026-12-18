// POST /functions/v1/ativar   (chamado pelo LAUNCHER; deploy com --no-verify-jwt)
// Corpo: { serial: "XXXXX-XXXXX-XXXXX-XXXXX-XXXXX", hwid: "<sha256 hex do hardware>" }
// Regra "igual ativador do Windows": a 1ª ativação prende a série ao PC; o mesmo PC pode
// reativar quantas vezes quiser; outro PC recebe "outro_pc" e o launcher trava a instalação.
// Anti força bruta: limite por IP e por série, respostas iguais para série inexistente/revogada.
import { admin, env, falha, hmacHex, ipDe, json, lerJson, SERIAL_RE } from '../_shared/comum.ts'

type Corpo = { serial?: unknown; hwid?: unknown }

const LIMITE_IP = 10       // tentativas por IP a cada 15 min
const LIMITE_FALHA_SERIAL = 8 // falhas por série a cada hora

Deno.serve(async (req) => {
  if (req.method !== 'POST') return falha('Método não permitido.', 405)
  const db = admin()
  const ipHash = (await hmacHex(env('HWID_PEPPER'), 'ip:' + ipDe(req))).slice(0, 32)

  const registrar = (serial: string | null, resultado: string) =>
    db.from('tentativas_ativacao').insert({ ip_hash: ipHash, serial, resultado })

  try {
    const desde15 = new Date(Date.now() - 15 * 60_000).toISOString()
    const { count: nIp } = await db.from('tentativas_ativacao').select('id', { count: 'exact', head: true })
      .eq('ip_hash', ipHash).gte('criado_em', desde15)
    if ((nIp ?? 0) >= LIMITE_IP) return falha('Muitas tentativas. Aguarde 15 minutos.', 429, { 'Retry-After': '900' })

    const b = await lerJson<Corpo>(req, 1024)
    const serial = typeof b?.serial === 'string' ? b.serial.trim().toUpperCase() : ''
    const hwid = typeof b?.hwid === 'string' ? b.hwid.trim().toLowerCase() : ''
    if (!SERIAL_RE.test(serial) || !/^[0-9a-f]{64}$/.test(hwid)) {
      await registrar(null, 'formato')
      return falha('Número de série inválido.', 400)
    }

    const desde60 = new Date(Date.now() - 60 * 60_000).toISOString()
    const { count: nSerial } = await db.from('tentativas_ativacao').select('id', { count: 'exact', head: true })
      .eq('serial', serial).neq('resultado', 'ok').neq('resultado', 'ativada').gte('criado_em', desde60)
    if ((nSerial ?? 0) >= LIMITE_FALHA_SERIAL) return falha('Muitas tentativas com esta série. Aguarde 1 hora.', 429, { 'Retry-After': '3600' })

    const hwidHash = await hmacHex(env('HWID_PEPPER'), 'hwid:' + hwid)
    const { data: r, error } = await db.rpc('ativar_licenca', { p_serial: serial, p_hwid_hash: hwidHash })
    if (error) throw error
    await registrar(serial, String(r))

    if (r === 'ativada' || r === 'ok') {
      return json({ ok: true, resultado: r, mensagem: r === 'ativada' ? 'Licença ativada neste PC.' : 'Licença confirmada.' })
    }
    if (r === 'outro_pc') {
      return json({ ok: false, resultado: 'outro_pc', erro: 'Este número de série já está ativado em outro PC. Cada licença vale para 1 PC. Fale com o suporte para trocar de PC.' }, 409)
    }
    return falha('Número de série inválido.', 403)
  } catch (e) {
    console.error('ativar', e instanceof Error ? e.message : e)
    return falha('Servidor de ativação indisponível. Tente de novo em alguns minutos.', 503)
  }
})
