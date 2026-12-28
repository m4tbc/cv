# Endpoint de contact anonyme (Cloudflare Worker)

Ce guide fournit un **Cloudflare Worker minimal** permettant de recevoir les messages du formulaire `#contact-modal` de `https://m4tbc.github.io/cv` **sans jamais exposer d'adresse e-mail** côté client ni dans le dépôt Git.

## Fonctionnalités incluses

1. **CORS strict** : autorise uniquement `https://m4tbc.github.io` ainsi que `http://localhost:*` / `http://127.0.0.1:*` pour le dev local (préflight `OPTIONS` géré).
2. **Anti-spam honeypot** : ignore silencieusement (`200 OK`) toute soumission contenant `_gotcha`.
3. **Validation & rate-limit** : borne la taille des champs (`name`, `role`, `message`) et limite le nombre de requêtes par IP (`5` requêtes / `10 min`, en mémoire d'isolate + support optionnel Cloudflare KV `RATE_LIMIT_KV`).
4. **Relais privé via secrets Worker** :
   - **Option A (recommandée, instantanée)** : webhook Discord privé via `WEBHOOK_URL`.
   - **Option B (e-mail privé)** : API Resend via `RESEND_API_KEY`, `FROM_EMAIL` et `TO_EMAIL` (stockés uniquement côté Cloudflare Secrets).

---

## 1. Code du Worker (`worker.js`)

```javascript
const ALLOWED_ORIGINS = [
  /^https:\/\/m4tbc\.github\.io$/,
  /^http:\/\/localhost(:\d+)?$/,
  /^http:\/\/127\.0\.0\.1(:\d+)?$/,
];

const RATE_WINDOW_SEC = 600; // 10 minutes
const RATE_MAX_REQ = 5;
const memoryRateMap = new Map();

function isAllowedOrigin(origin) {
  return Boolean(origin && ALLOWED_ORIGINS.some((re) => re.test(origin)));
}

function corsHeaders(origin) {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Accept",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

function jsonResponse(body, status, origin) {
  const headers = { "Content-Type": "application/json; charset=utf-8" };
  if (origin) Object.assign(headers, corsHeaders(origin));
  return new Response(JSON.stringify(body), { status, headers });
}

async function checkRateLimit(ip, env) {
  const key = `rl:${ip}`;
  const now = Math.floor(Date.now() / 1000);

  // Si un namespace KV RATE_LIMIT_KV est lié, rate-limit persistant entre isolates
  if (env.RATE_LIMIT_KV) {
    const raw = await env.RATE_LIMIT_KV.get(key);
    const count = raw ? parseInt(raw, 10) : 0;
    if (count >= RATE_MAX_REQ) return false;
    await env.RATE_LIMIT_KV.put(key, String(count + 1), { expirationTtl: RATE_WINDOW_SEC });
    return true;
  }

  // Fallback léger en mémoire d'isolate
  const entry = memoryRateMap.get(key);
  if (!entry || entry.resetAt <= now) {
    memoryRateMap.set(key, { count: 1, resetAt: now + RATE_WINDOW_SEC });
    return true;
  }
  if (entry.count >= RATE_MAX_REQ) return false;
  entry.count += 1;
  return true;
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";

    if (request.method === "OPTIONS") {
      if (!isAllowedOrigin(origin)) {
        return new Response(null, { status: 403 });
      }
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }

    if (request.method !== "POST") {
      return jsonResponse({ error: "Method not allowed" }, 405, isAllowedOrigin(origin) ? origin : "");
    }

    if (!isAllowedOrigin(origin)) {
      return jsonResponse({ error: "Origin not allowed" }, 403, "");
    }

    const ip = request.headers.get("CF-Connecting-IP") || "unknown";
    const allowed = await checkRateLimit(ip, env);
    if (!allowed) {
      return jsonResponse({ error: "Trop de requêtes, réessayez plus tard." }, 429, origin);
    }

    let payload;
    try {
      payload = await request.json();
    } catch {
      return jsonResponse({ error: "Invalid JSON" }, 400, origin);
    }

    // Honeypot : succès silencieux sans envoi
    if (String(payload?._gotcha || "").trim()) {
      return jsonResponse({ ok: true }, 200, origin);
    }

    const name = String(payload?.name || "").trim().slice(0, 120);
    const role = String(payload?.role || "").trim().slice(0, 160);
    const message = String(payload?.message || "").trim().slice(0, 3000);
    const source = String(payload?.source || "m4tbc.github.io/cv").slice(0, 80);
    const ts = String(payload?.ts || new Date().toISOString()).slice(0, 40);

    if (name.length < 2 || message.length < 5) {
      return jsonResponse({ error: "Champs requis incomplets." }, 400, origin);
    }

    // Option A : Relais vers un webhook Discord / Slack privé
    if (env.WEBHOOK_URL) {
      const discordBody = {
        embeds: [
          {
            title: "📩 Nouveau message via CV-as-Code",
            color: 0x38bdf8,
            fields: [
              { name: "Nom / Prénom", value: name, inline: true },
              { name: "Organisation / Poste", value: role || "Non précisé", inline: true },
              { name: "Message", value: message.slice(0, 1024) },
            ],
            footer: { text: `${source} • ${ts}` },
          },
        ],
      };

      const res = await fetch(env.WEBHOOK_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "User-Agent": "CV-Contact-Worker/1.0",
        },
        body: JSON.stringify(discordBody),
      });

      if (!res.ok) {
        return jsonResponse({ error: "Erreur relais webhook" }, 502, origin);
      }
      return jsonResponse({ ok: true }, 200, origin);
    }

    // Option B : Relais e-mail via API Resend (secrets stockés uniquement côté Cloudflare)
    if (env.RESEND_API_KEY && env.TO_EMAIL && env.FROM_EMAIL) {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: env.FROM_EMAIL,
          to: [env.TO_EMAIL],
          subject: `[CV] Nouveau message de ${name}`,
          text: `Nom : ${name}\nOrganisation / Poste : ${role || "Non précisé"}\nSource : ${source}\nDate : ${ts}\n\n${message}`,
        }),
      });

      if (!res.ok) {
        return jsonResponse({ error: "Erreur relais e-mail" }, 502, origin);
      }
      return jsonResponse({ ok: true }, 200, origin);
    }

    return jsonResponse({ error: "Worker non configuré (WEBHOOK_URL ou RESEND_API_KEY manquant)" }, 500, origin);
  },
};
```

---

## 2. Déploiement rapide (`wrangler`)

```bash
# 1. Créer un dossier dédié (hors du repo public cv) et y placer worker.js + wrangler.toml
cat <<'EOF' > wrangler.toml
name = "cv-contact-relay"
main = "worker.js"
compatibility_date = "2025-01-01"
EOF

# 2. Ajouter le secret côté Cloudflare (Option A : Discord/Slack)
npx wrangler secret put WEBHOOK_URL
# (ou Option B Resend : RESEND_API_KEY, FROM_EMAIL, TO_EMAIL)

# 3. Déployer
npx wrangler deploy
```

## 3. Activer dans `cv.yaml`

Copiez l'URL publique du Worker (`https://cv-contact-relay.<votre-sous-domaine>.workers.dev`) dans `cv.yaml` :

```yaml
profile:
  contact_endpoint: "https://cv-contact-relay.<votre-sous-domaine>.workers.dev"
```

Puis poussez sur `main` : GitHub Actions recompile automatiquement `dist/index.html` et active le bouton **Envoyer** de la modale Contact.
