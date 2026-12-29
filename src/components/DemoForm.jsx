import { useState } from 'react'

// Formulaire de dépôt de démo — 100 % champs obligatoires, accessible (labels, required,
// aria-describedby, région de statut aria-live), honeypot anti-spam.
// Envoi vers le Worker Cloudflare (VITE_DEMO_FORM_URL) : validation + mail de confirmation
// à l'émetteur (Brevo). Aucun fichier n'est stocké côté serveur : un simple lien suffit.
const ENDPOINT = import.meta.env.VITE_DEMO_FORM_URL || 'https://demo.le-label.org'

export default function DemoForm() {
  const [status, setStatus] = useState({ state: 'idle', message: '' }) // idle | sending | ok | error
  const [ref, setRef] = useState('')

  const onSubmit = async (e) => {
    e.preventDefault()
    const form = e.currentTarget
    const data = new FormData(form)
    if (data.get('website')) return // honeypot rempli = bot
    setStatus({ state: 'sending', message: 'Envoi du dépôt en cours…' })
    try {
      const res = await fetch(ENDPOINT, { method: 'POST', body: data })
      const json = await res.json().catch(() => ({}))
      if (res.ok && json.ok) {
        setRef(json.ref || '')
        setStatus({
          state: 'ok',
          message: `Dépôt bien reçu (référence ${json.ref || '—'}). Un mail de confirmation vient de vous être envoyé. Merci !`
        })
        form.reset()
      } else {
        setStatus({
          state: 'error',
          message: `Le dépôt n'a pas abouti : ${json.error || 'erreur inconnue'}. Réessayez, ou écrivez à demos@le-label.org.`
        })
      }
    } catch {
      setStatus({
        state: 'error',
        message: "Le dépôt n'a pas abouti (problème réseau). Réessayez, ou écrivez à demos@le-label.org."
      })
    }
  }

  const busy = status.state === 'sending'

  return (
    <form className="demo-form" onSubmit={onSubmit} noValidate={false}>
      <p className="__row textsize-small">
        Tous les champs sont obligatoires. Aucun fichier n'est stocké : indiquez simplement un lien vers votre démo.
      </p>

      <div className="__row">
        <label htmlFor="demo-artiste">Nom de l’artiste / du projet *</label>
        <input id="demo-artiste" name="artiste" type="text" required autoComplete="off" />
      </div>

      <div className="__row">
        <label htmlFor="demo-email">E-mail de contact *</label>
        <input id="demo-email" name="email" type="email" required autoComplete="email" />
      </div>

      <div className="__row">
        <label htmlFor="demo-teaser">
          Teaser de présentation du projet * <span aria-hidden="true">(50 caractères min.)</span>
        </label>
        <textarea
          id="demo-teaser"
          name="teaser"
          required
          minLength={50}
          rows={5}
          aria-describedby="demo-teaser-hint"
          placeholder="En deux ou trois phrases : qui êtes-vous, quel son, quelle histoire ?"
        />
        <p id="demo-teaser-hint" className="textsize-small">Présentez votre projet en quelques lignes — c’est la première chose qu’on lit.</p>
      </div>

      <div className="__row">
        <label htmlFor="demo-lien">Lien vers votre démo (Bandcamp, SoundCloud, WeTransfer, Drive…) *</label>
        <input id="demo-lien" name="lien" type="url" required placeholder="https://…" aria-describedby="demo-lien-hint" />
        <p id="demo-lien-hint" className="textsize-small">Lien valide en http(s) — écoute ou téléchargement. Aucun fichier n'est envoyé ni stocké.</p>
      </div>

      {/* honeypot anti-spam : invisible pour les humains */}
      <div aria-hidden="true" style={{ position: 'absolute', left: '-9999px' }}>
        <label htmlFor="demo-website">Site web</label>
        <input id="demo-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <p className="__row">
        <button type="submit" className="button" disabled={busy} aria-busy={busy}>
          {busy ? 'Envoi en cours…' : 'Déposer ma démo'}
        </button>
      </p>

      <p
        role="status"
        aria-live="polite"
        className={`__row demo-status demo-status--${status.state}`}
      >
        {status.message}
        {status.state === 'ok' && ref && <br />}
        {status.state === 'ok' && ref && <small>Référence de dépôt : <strong>{ref}</strong> (conservez-la).</small>}
      </p>
    </form>
  )
}
