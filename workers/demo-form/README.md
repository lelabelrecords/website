# Worker « dépôt de démo » — Le Label Records

Formulaire `/le-label/demo` → ce Worker → **mail de confirmation** à l'émetteur (Brevo transactionnel) + copie au label. **Aucun fichier n'est stocké** : le formulaire envoie un simple lien (texte) vers la démo — plus de pièce jointe, plus de stockage R2 (minimisation des données, RGPD).

## Déploiement (compte Cloudflare gratuit)

```bash
cd workers/demo-form
npx wrangler login

# Secrets
npx wrangler secret put DEMO_FORM_API_KEY   # clé API transactionnelle Brevo (déjà utilisée pour la newsletter) ; BREVO_API_KEY accepté en repli
npx wrangler secret put NOTIFY_WEBHOOK    # optionnel : webhook Matrix/Telegram pour notifier le label

# Déployer + domaine custom
npx wrangler deploy
# Dashboard Workers → le-label-demo-form → Settings → Triggers → Custom Domains : demo.le-label.org
```

## Côté site (Pages)

Ajouter la variable d'environnement **VITE_DEMO_FORM_URL = https://demo.le-label.org**
(dashboard Pages → projet « website » → Settings → Environment variables → Production),
puis rebuild. Le formulaire poste en multipart vers ce Worker.

## Contrat

Champs : `artiste`, `email`, `teaser` (50 car. min.), `lien` (URL http(s) valide, jamais fetchée côté serveur), honeypot `website`.
Réponse : `{ ok: true, ref }` ou `{ ok: false, error }` en 4xx.
