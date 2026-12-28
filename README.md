# CV-as-Code (`https://m4tbc.github.io/cv`)

Générateur statique minimaliste en Python (**zéro Node.js, zéro framework front**) qui compile une source de vérité YAML (`cv.yaml`) en une interface web sobre façon console DevOps / Infra et en un CV imprimable **PDF / ATS-ready**.

## Architecture

```text
cv.yaml                    # Source de vérité unique (profil, expériences, études de cas, stack, formation)
build.py                   # Compilateur statique Python (Jinja2 + horodatage UTC + copie static/)
templates/index.html.j2    # Template HTML5 sémantique (écran sombre + en-tête ATS @media print)
static/
├── style.css              # Thème sombre mat + feuille @media print fond blanc ATS
└── app.js                 # JS vanilla : scroll-spy, filtres compétences/focus, pipeline export PDF
.github/workflows/
└── deploy.yml             # CI/CD GitHub Actions -> GitHub Pages (artefact dist/)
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

## Personnalisation

1. Éditer `cv.yaml` et remplacer les placeholders entre `[CROCHETS]` (nom, email, téléphone, LinkedIn, dates/entreprises, détails de Squirly et formation).
2. Recompiler avec `python build.py` et vérifier le rendu écran ainsi que l'aperçu d'impression (`Export PDF / ATS` → *Enregistrer en PDF*).

## Déploiement sur GitHub Pages

1. Créer un dépôt GitHub `cv` sous le compte `m4tbc` (ou renommer si besoin).
2. Pousser le projet sur la branche `main` :
   ```bash
   git init -b main
   git add .
   git commit -m "feat: initial cv-as-code skeleton"
   git remote add origin git@github.com:m4tbc/cv.git
   git push -u origin main
   ```
3. Dans **Settings → Pages → Build and deployment**, sélectionner **Source: GitHub Actions**.
4. À chaque `push` sur `main` (ou déclenchement manuel via **Actions → Deploy CV-as-Code to GitHub Pages → Run workflow**), le site est compilé et publié sur `https://m4tbc.github.io/cv`.
