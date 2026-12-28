#!/usr/bin/env python3
"""Générateur statique CV-as-Code : cv.yaml + Jinja2 -> dist/."""

from __future__ import annotations

import argparse
import http.server
import os
import re
import shutil
import subprocess
import sys
import unicodedata
from datetime import datetime, timezone
from pathlib import Path

import yaml
from jinja2 import Environment, FileSystemLoader, StrictUndefined

ROOT_DIR = Path(__file__).resolve().parent
DATA_FILE = ROOT_DIR / "cv.yaml"
TEMPLATES_DIR = ROOT_DIR / "templates"
STATIC_DIR = ROOT_DIR / "static"
DIST_DIR = ROOT_DIR / "dist"


def get_git_short_sha() -> str:
    """Retourne le hash Git court courant si disponible, sinon 'local'."""
    try:
        res = subprocess.run(
            ["git", "rev-parse", "--short", "HEAD"],
            cwd=ROOT_DIR,
            capture_output=True,
            text=True,
            timeout=3,
            check=True,
        )
        sha = res.stdout.strip()
        return sha or "local"
    except Exception:
        return "local"


def load_cv_data(path: Path) -> dict:
    if not path.exists():
        raise FileNotFoundError(f"Fichier source introuvable : {path}")
    with path.open("r", encoding="utf-8") as handle:
        data = yaml.safe_load(handle)
    if not isinstance(data, dict):
        raise ValueError("cv.yaml doit contenir un objet YAML valide à la racine.")
    required_keys = ("profile", "skills", "experiences", "projects", "education")
    missing = [key for key in required_keys if key not in data]
    if missing:
        raise ValueError(f"Sections manquantes dans cv.yaml : {', '.join(missing)}")
    return data


def slugify(text: str) -> str:
    norm = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode("ascii")
    slug = re.sub(r"[^a-z0-9]+", "-", norm.lower()).strip("-")
    return slug or "group"


def resolve_asset_logo(folder: str, slug: str) -> str:
    """Cherche static/assets/<folder>/<slug>.(svg|png|webp) et renvoie le chemin relatif web."""
    clean = slugify(slug) if slug else ""
    if not clean:
        return ""
    base = STATIC_DIR / "assets" / folder
    for ext in (".svg", ".png", ".webp"):
        candidate = base / f"{clean}{ext}"
        if candidate.is_file():
            return f"./static/assets/{folder}/{clean}{ext}"
    return ""


def make_initials(text: str, fallback: str = "•") -> str:
    words = [w for w in re.split(r"[^A-Za-zÀ-ÿ0-9]+", text or "") if w]
    if not words:
        return fallback
    if len(words) == 1:
        return words[0][:2].upper()
    return (words[0][0] + words[1][0]).upper()


def normalize_cv_data(raw: dict) -> dict:
    """Normalise cv.yaml (sans modifier le fichier source) pour le rendu Jinja2."""
    cv = dict(raw)

    # 1. Métadonnées par défaut si absentes de cv.yaml
    default_meta = {
        "app_name": "cv-as-code",
        "env": "prod",
        "target": "Infra / DevOps / IaC",
        "site_url": "https://m4tbc.github.io/",
    }
    cv["meta"] = {**default_meta, **(cv.get("meta") or {})}

    # 2. Profil : headline + statut du formulaire de contact anonyme (zéro email/téléphone)
    profile = dict(cv.get("profile") or {})
    profile["headline"] = profile.get("headline") or profile.get("role") or ""

    def _is_real_url(url: str) -> bool:
        val = (url or "").strip()
        return bool(
            val
            and "[" not in val
            and "]" not in val
            and "placeholder" not in val.lower()
            and val.startswith(("http://", "https://"))
        )

    contact_url = str(profile.get("contact_form_url") or "").strip()
    contact_endpoint = str(profile.get("contact_endpoint") or "").strip()
    profile["contact_form_ready"] = _is_real_url(contact_url)
    profile["contact_endpoint"] = contact_endpoint if _is_real_url(contact_endpoint) else ""
    profile["contact_endpoint_ready"] = bool(profile["contact_endpoint"])
    cv["profile"] = profile

    # 3. Compétences : accepte un mapping {Catégorie: [items]} ou une liste structurée
    raw_skills = cv.get("skills")
    normalized_skills = []
    if isinstance(raw_skills, dict):
        for category, items in raw_skills.items():
            normalized_skills.append(
                {
                    "id": slugify(str(category)),
                    "category": str(category),
                    "description": "",
                    "items": list(items or []),
                }
            )
    elif isinstance(raw_skills, list):
        for group in raw_skills:
            if not isinstance(group, dict):
                continue
            cat = str(group.get("category") or "Autres")
            normalized_skills.append(
                {
                    "id": str(group.get("id") or slugify(cat)),
                    "category": cat,
                    "description": str(group.get("description") or ""),
                    "items": list(group.get("items") or []),
                }
            )
    cv["skills"] = normalized_skills

    # 4. Expériences : résolution sécurisée du logo d'organisation + fallback initiales
    normalized_experiences = []
    for exp in cv.get("experiences") or []:
        if not isinstance(exp, dict):
            continue
        item = dict(exp)
        org_label = str(item.get("org") or item.get("company") or "")
        org_slug = str(item.get("org_logo") or slugify(org_label.split("(")[0]))
        item["org_logo_src"] = resolve_asset_logo("orgs", org_slug)
        item["org_initials"] = str(item.get("org_initials") or make_initials(org_label, "OP"))[:3]
        normalized_experiences.append(item)
    cv["experiences"] = normalized_experiences

    # 5. Projets / Portfolio : promesse (headline), logo SVG/image local et statut repo
    normalized_projects = []
    for proj in cv.get("projects") or []:
        if not isinstance(proj, dict):
            continue
        item = dict(proj)
        name = str(item.get("name") or "Projet")
        item["headline"] = str(
            item.get("headline")
            or item.get("tagline")
            or item.get("angle")
            or name
        ).strip()
        logo_slug = str(item.get("logo") or slugify(name.split("/")[0]))
        item["logo_src"] = resolve_asset_logo("projects", logo_slug)
        item["logo_initials"] = make_initials(name, "PR")[:2]

        repo_url = str(item.get("repo_url") or "").strip()
        raw_status = str(item.get("repo_status") or "").strip().lower()
        if raw_status in ("public", "private"):
            repo_status = raw_status
        elif repo_url:
            repo_status = "public"
        else:
            repo_status = "private"
        item["repo_url"] = repo_url
        item["repo_status"] = repo_status
        site_url = str(item.get("site_url") or "").strip()
        item["site_url"] = site_url
        item["site_label"] = str(item.get("site_label") or ("Site web" if site_url else "")).strip()
        demo_url = str(item.get("demo_url") or "").strip()
        item["demo_url"] = demo_url
        item["demo_label"] = str(item.get("demo_label") or ("Démo" if demo_url else "")).strip()
        item["demo_note"] = str(item.get("demo_note") or "").strip()
        normalized_projects.append(item)
    cv["projects"] = normalized_projects

    # 6. Formations continues : normalise course_url et certificate_url (vérifie l'existence locale)
    normalized_trainings = []
    for tr in cv.get("trainings") or []:
        if not isinstance(tr, dict):
            continue
        item = dict(tr)
        item["course_url"] = str(item.get("course_url") or "").strip()
        raw_cert = str(item.get("certificate_url") or "").strip()
        if raw_cert.startswith(("http://", "https://")):
            item["certificate_url"] = raw_cert
        elif raw_cert:
            rel_cert = raw_cert.lstrip("./")
            if (ROOT_DIR / rel_cert).is_file():
                item["certificate_url"] = f"./{rel_cert}"
            else:
                item["certificate_url"] = ""
        else:
            item["certificate_url"] = ""
        normalized_trainings.append(item)
    cv["trainings"] = normalized_trainings

    return cv


def build_site(output_dir: Path = DIST_DIR) -> Path:
    cv = normalize_cv_data(load_cv_data(DATA_FILE))
    now_utc = datetime.now(timezone.utc)
    build_info = {
        "timestamp_utc": now_utc.strftime("%Y-%m-%d %H:%M UTC"),
        "date_iso": now_utc.strftime("%Y-%m-%d"),
        "year": now_utc.strftime("%Y"),
        "commit": os.getenv("GITHUB_SHA", "")[:7] or get_git_short_sha(),
    }

    env = Environment(
        loader=FileSystemLoader(str(TEMPLATES_DIR)),
        autoescape=True,
        trim_blocks=True,
        lstrip_blocks=True,
        undefined=StrictUndefined,
    )
    template = env.get_template("index.html.j2")
    rendered_html = template.render(cv=cv, build=build_info)

    if output_dir.exists():
        shutil.rmtree(output_dir)
    output_dir.mkdir(parents=True, exist_ok=True)

    index_path = output_dir / "index.html"
    index_path.write_text(rendered_html, encoding="utf-8")

    if STATIC_DIR.exists():
        shutil.copytree(STATIC_DIR, output_dir / "static")

    # Désactive Jekyll sur GitHub Pages
    (output_dir / ".nojekyll").write_text("", encoding="utf-8")
    return index_path


def serve_dist(port: int) -> None:
    os.chdir(DIST_DIR)
    handler = http.server.SimpleHTTPRequestHandler
    with http.server.ThreadingHTTPServer(("127.0.0.1", port), handler) as httpd:
        print(f"Aperçu local : http://127.0.0.1:{port} (Ctrl+C pour arrêter)")
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nServeur arrêté.")


def main() -> int:
    parser = argparse.ArgumentParser(description="Compile cv.yaml en site statique dans dist/.")
    parser.add_argument(
        "--serve",
        action="store_true",
        help="Lance un serveur HTTP local sur dist/ après la compilation.",
    )
    parser.add_argument(
        "--port",
        type=int,
        default=8000,
        help="Port du serveur local avec --serve (défaut : 8000).",
    )
    args = parser.parse_args()

    index_path = build_site()
    print(f"Build OK -> {index_path}")
    if args.serve:
        serve_dist(args.port)
    return 0


if __name__ == "__main__":
    sys.exit(main())
