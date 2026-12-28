# Logos d'organisations (optionnel)

Par défaut, aucune marque tierce n'est versionnée dans ce dépôt : le site affiche un monogramme propre (`org_initials`) pour chaque expérience.

Pour afficher des logos locaux à gauche des expériences, déposez simplement des fichiers `.svg`, `.png` ou `.webp` dans ce dossier en reprenant le slug `org_logo` défini dans `cv.yaml` :

- `accenture.svg` (ou `.png` / `.webp`)
- `inrae.svg` (ou `.png` / `.webp`)
- `aprr.svg` (ou `.png` / `.webp`)
- `armee-de-terre.svg` (ou `.png` / `.webp`)

Relancez ensuite `python3 build.py` : le script détecte automatiquement les fichiers présents et bascule sans erreur sur le monogramme pour ceux absents.
