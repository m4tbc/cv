# CV-as-Code (`https://m4tbc.github.io/`)

Générateur statique minimaliste en Python (**zéro Node.js, zéro framework front**) qui compile une source de vérité YAML (`cv.yaml`) en un portfolio DevOps/Infra et un CV imprimable **PDF Moderne (2 pages) & ATS**.

## Architecture

```text
cv.yaml                    # Source de vérité unique (profil, expériences, portfolio, stack, diplômes, formations)
build.py                   # Compilateur statique Python (Jinja2 + hash Git court + copie static/)
templates/index.html.j2    # Template HTML5 sémantique (écran sombre + impression Moderne / ATS)
static/
├── style.css              # Thème sombre mat + feuille @media print (Moderne 2 pages & ATS)
└── app.js                 # JS vanilla : scroll-spy, filtres, canvas Hero, modale Contact & Export PDF
.github/workflows/
└── deploy.yml             # CI/CD GitHub Actions -> GitHub Pages (racine https://m4tbc.github.io/)
dist/                      # Artefact statique généré (ignoré par Git)
```

## Démarrage en local

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

# Compiler le site dans dist/
python build.py

# Compiler + lancer un aperçu local sur http://127.0.0.1:8000
python build.py --serve
```

## Déploiement sur la racine GitHub Pages (`https://m4tbc.github.io/`)

Tous les assets (`./static/...`) utilisent des chemins relatifs compatibles avec la racine `/` comme avec un aperçu local. Deux modes de déploiement sont supportés par `.github/workflows/deploy.yml` :

### Option A — Héberger directement dans le dépôt `m4tbc/m4tbc.github.io` (recommandé, zéro secret)
1. Créer ou renommer le dépôt GitHub en `m4tbc/m4tbc.github.io`.
2. Dans **Settings → Pages → Build and deployment**, sélectionner **Source: GitHub Actions**.
3. À chaque `push` sur `main`, le job `deploy` publie `dist/` directement sur `https://m4tbc.github.io/`.

### Option B — Conserver les sources dans `m4tbc/cv` et publier `dist/` vers `m4tbc/m4tbc.github.io`
1. Créer le dépôt public `m4tbc/m4tbc.github.io` avec **Settings → Pages → Source: Deploy from a branch (`main` / `/(root)`)**.
2. Créer un **Fine-grained Personal Access Token** GitHub limité au dépôt `m4tbc/m4tbc.github.io` avec la permission **Contents: Read and write**.
3. Dans `m4tbc/cv` → **Settings → Secrets and variables → Actions** :
   - Ajouter le **Secret** `PAGES_DEPLOY_TOKEN` (valeur du token).
   - *(Optionnel)* Variables `PAGES_TARGET_REPO` (défaut : `m4tbc/m4tbc.github.io`) et `PAGES_TARGET_BRANCH` (défaut : `main`).
4. À chaque `push` sur `main`, le job `publish_root` synchronise automatiquement le contenu de `dist/` (avec `.nojekyll`) vers `m4tbc/m4tbc.github.io`. Si `PAGES_DEPLOY_TOKEN` n'est pas défini, ce job est simplement ignoré sans casser la CI.
