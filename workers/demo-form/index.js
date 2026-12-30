// Worker Cloudflare — dépôt de démos Le Label Records
// POST multipart/form-data -> validation -> mail de confirmation à l'émetteur (Brevo transactionnel)
// + copie au label + webhook optionnel.
// Aucun fichier stocké : le formulaire envoie un simple lien (texte) vers la démo.

const cors = (origin) => ({
  'Access-Control-Allow-Origin': origin,
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type'
})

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

    // 1) mail de confirmation à l'émetteur + copie au label (Brevo transactionnel)
    const from = env.FROM_EMAIL || 'demos@le-label.org'
    const labelMail = env.LABEL_EMAIL || from
    const subject = `Démo reçue — ${artiste} (réf. ${ref})`
    const text = `Bonjour ${artiste},\\n\\nVotre démo a bien été déposée (référence ${ref}).\\n\\nRécap :\\n- Teaser : ${teaser}\\n- Lien vers la démo : ${lien}\\n\\nAucun fichier n'a été stocké : le lien suffit.\\nNous revenons vers vous après écoute.\\n\\nLe Label Records — Nîmes`
    const brevoKey = env.DEMO_FORM_API_KEY || env.BREVO_API_KEY
    let mailSent = false; let brevoStatus = 0
    if (brevoKey) {
      const payload = {
        sender: { name: 'Le Label Records', email: from },
        to: [{ email, name: artiste }],
        cc: [{ email: labelMail }],
        subject,
        textContent: text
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
