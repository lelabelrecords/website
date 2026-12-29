# Le Label Records — Site web

Site vitrine du **Le Label Records**, label indépendant basé à Nîmes.

**React + Vite + SCSS**, design brutaliste maison (rouge `#db0000`, grille stricte, typographie Archivo auto-hébergée), pensé **écoconception** (aucune image raster, 0 requête font, ~100 Ko au total) et **accessibilité** (landmarks sémantiques, contrastes AA, `prefers-reduced-motion` respecté).

## Liens

| Environnement | URL |
| --- | --- |
| Production | https://le-label.org |
| Preview Cloudflare Pages | https://website-1zw.pages.dev |
| Design system (Storybook, `noindex`) | https://lelabelrecords.github.io/website/ |
| Cartes de visite | https://le-label.org/vcard/ |
| Doc d'exploitation (runbook, secrets, pièges connus) | Notion « Le Label » → Documentation → « 📚 le-label.org (website) » |

## Déploiement

```
push sur main  (GitHub lelabelrecords/website)
   ├─► GitHub Actions ci.yml : build + audit + budget + tests + lighthouse
   └─► Cloudflare Pages « website » (projet connecté au dépôt, build natif)
         build : npm ci && npm run build  →  dist/   (deploy command vide)
         → https://le-label.org
```

Rollback : Cloudflare Pages → Deployments → **Revert**. Les releases sont taguées (`v1.0.0…`, voir `CHANGELOG.md`).

## Contenu : CMS Notion

Le contenu est édité dans Notion (espace « Le Label », page « CMS — le-label.org », 9 bases) puis publié par un sync qui régénère les `data/*.json` commités :

- GitHub → Actions → workflow **« notion-sync (manuel) »** → Run workflow (`main`) : resync, puis commit `chore(cms): sync Notion vers data/*.json` et push **uniquement si `data/` a changé** → CI + déploiement. Aucune dérive = aucun redéploiement.
- État « Publié » → embarqué ; « Masqué » → embarqué avec `hidden: true` ; « Brouillon » → `data/drafts.json` (non embarqué).
- Validation bloquante : `scripts/sync-notion.mjs` échoue (et le build CI avec) si une ligne est invalide (slug `^[a-z0-9-]+$`, type requis, date ISO, URL valide…).
- En secours, le contenu reste éditable directement dans `data/` : éditer les JSON, commit, push sur `main`.
- Le secret `NOTION_TOKEN` (connexion Notion « website-sync ») vit uniquement dans les **secrets Actions** du dépôt — jamais en clair dans le code, les docs ou un chat.

## Développement local

```bash
npm ci
npm run dev            # http://localhost:5173
npm run build          # build de production → dist/
npm run preview        # sert dist/ en local
npm run test:sync      # tests du mapping Notion (sans token)
npm run test:budget   # budgets écolo (0 fichier font dans dist/, tailles)
npm run storybook      # design system : http://localhost:6006
```

Le contrat écrit du design system est servi en dev sur `/design-system` (dev-only, non embarqué en production). Charte logo : story `Composants/Logo` (Storybook) — SVG uniquement, ratio fixe, variantes rouge / mono / blanc-sur-accent.

## Qualité & sécurité

CI `ci.yml` à chaque push/PR sur `main` : build + validation du `dist/`, `npm audit`, budgets écolo, tests du sync Notion, tests Storybook, Lighthouse.

- En-têtes de sécurité servis par `public/_headers` (CSP strict, HSTS, `nosniff`, etc.), `security.txt` (RFC 9116) dans `public/.well-known/`, `robots.txt` + sitemap générés au build.
- Dependabot hebdomadaire (`.github/dependabot.yml`) : relire la PR après une CI verte avant de merger.
- Branche `main` protégée (force-push interdit), secret scanning + push protection actifs, 2FA requise.

## Structure

```
├── data/                    # contenu (JSON) : config, artistes, sorties, evenements, news, presse, drafts, vcards…
├── public/                  # statique : logo SVG, favicon, _headers, _redirects, vcard/, .well-known/security.txt
├── src/
│   ├── components/          # composants UI + stories
│   ├── pages/               # Home, Artiste, Catalogue, Agenda, Radio, Presse, LeLabel, Demo, MentionsLegales, 404
│   ├── data.js              # chargement des JSON + formatage des dates (fr-FR)
│   └── styles/              # design system SCSS (tokens, grille, a11y)
├── scripts/                 # sync-notion, budget, sitemap, lighthouse, og-image…
└── .github/workflows/       # ci.yml, notion-sync.yml, storybook-pages.yml
```

## Contribuer

Les PRs sont bienvenues (template : `.github/PULL_REQUEST_TEMPLATE.md`). La documentation d'exploitation complète — infra Cloudflare, runbook, inventaire des secrets (noms et scopes, jamais de valeurs), historique des incidents — vit dans Notion, espace « Le Label » → Documentation → « 📚 le-label.org (website) ».
