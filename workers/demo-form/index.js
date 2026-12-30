// Worker Cloudflare — dépôt de démos Le Label Records
// POST multipart/form-data -> validation -> mail de confirmation à l'émetteur (Brevo transactionnel)
// + copie au label + webhook optionnel.
// Aucun fichier stocké : le formulaire envoie un simple lien (texte) vers la démo.

const cors = (origin) => ({
  'Access-Control-Allow-Origin': origin,
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type'
})

const escapeHtml = (s) => s
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;')

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || ''
    const allowed = env.ALLOWED_ORIGIN || 'https://le-label.org'
    const headers = { ...cors(allowed.includes(origin) ? origin : allowed), 'Content-Type': 'application/json' }

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers })
    if (request.method !== 'POST') {
      return new Response(JSON.stringify({ ok: false, error: 'Méthode non autorisée' }), { status: 405, headers })
    }

    let form
    try {
      form = await request.formData()
    } catch {
      return new Response(JSON.stringify({ ok: false, error: 'Formulaire illisible' }), { status: 400, headers })
    }

    // honeypot anti-spam
    if (form.get('website')) {
      return new Response(JSON.stringify({ ok: true, ref: 'ok' }), { status: 200, headers }) // silencieux
    }

    const artiste = (form.get('artiste') || '').toString().trim()
    const email = (form.get('email') || '').toString().trim()
    const teaser = (form.get('teaser') || '').toString().trim()
    const lien = (form.get('lien') || '').toString().trim()

    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    // URL stricte : http(s), sans identifiants user:pass@, longueur raisonnable.
    // Jamais fetchée côté serveur (anti-SSRF) : stockée/envoyée en texte brut uniquement.
    const lienOk = /^https?:\/\/[^\s/]+\.[^\s/]+(\/\S*)?$/i.test(lien) && !lien.includes('@') && lien.length <= 500

    if (!artiste || !emailOk || teaser.length < 50 || !lienOk) {
      return new Response(
        JSON.stringify({ ok: false, error: 'Champs manquants ou invalides (artiste, e-mail valide, teaser 50 car. min., lien http(s) valide).' }),
        { status: 400, headers }
      )
    }

    const ref = `demo-${new Date().toISOString().slice(0, 10)}-${Math.random().toString(36).slice(2, 8)}`

    // 1) mail de confirmation à l'émetteur + copie au label (Brevo transactionnel), texte + HTML
    const from = env.FROM_EMAIL || 'demos@le-label.org'
    const labelMail = env.LABEL_EMAIL || from
    const subject = `Démo reçue — ${artiste} (réf. ${ref})`
    const text = [
      `Bonjour ${artiste},`,
      '',
      `Votre démo a bien été déposée (référence ${ref}).`,
      '',
      'Récap :',
      `- Teaser : ${teaser}`,
      `- Lien vers la démo : ${lien}`,
      '',
      "Aucun fichier n'a été stocké : le lien suffit.",
      'Nous revenons vers vous après écoute.',
      '',
      'Le Label Records — Nîmes'
    ].join('\n')
    const html = `<!doctype html>
<html><body style="margin:0;padding:24px;font-family:Arial,Helvetica,sans-serif;color:#343434;background:#ffffff">
  <p style="border-left:4px solid #DB0000;padding-left:12px;font-size:16px">Bonjour <strong>${escapeHtml(artiste)}</strong>,</p>
  <p>Votre démo a bien été déposée — référence <strong style="color:#DB0000">${ref}</strong>.</p>
  <p style="background:#f7f7f7;border:1px solid #eee;padding:12px"><strong>Teaser :</strong><br>${escapeHtml(teaser).replace(/\n/g, '<br>')}</p>
  <p><strong>Lien vers la démo :</strong> <a href="${escapeHtml(lien)}" style="color:#DB0000">${escapeHtml(lien)}</a></p>
  <p>Aucun fichier n'a été stocké : le lien suffit. Nous revenons vers vous après écoute.</p>
  <p style="color:#DB0000;font-weight:bold;margin-top:24px">Le Label Records — Nîmes</p>
</body></html>`
    const brevoKey = env.DEMO_FORM_API_KEY || env.BREVO_API_KEY
    let mailSent = false; let brevoStatus = 0
    if (brevoKey) {
      const payload = {
        sender: { name: 'Le Label Records', email: from },
        to: [{ email, name: artiste }],
        cc: [{ email: labelMail }],
        subject,
        textContent: text,
        htmlContent: html
      }
      const brevoRes = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: { 'api-key': brevoKey, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      }).catch(() => null)
      mailSent = !!(brevoRes && brevoRes.ok); brevoStatus = brevoRes ? brevoRes.status : 0
      if (brevoRes && !brevoRes.ok) console.error('Brevo error', brevoRes.status, await brevoRes.text().catch(() => ''))
    }

    // 2) notification légère optionnelle (Matrix/Telegram…)
    if (env.NOTIFY_WEBHOOK) {
      await fetch(env.NOTIFY_WEBHOOK, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: `🎧 Nouvelle démo : ${artiste} — réf. ${ref} — ${lien}` })
      }).catch(() => {})
    }

    return new Response(JSON.stringify({ ok: true, ref, mailSent, keyPresent: !!brevoKey, brevoStatus }), { status: 200, headers })
  }
}
