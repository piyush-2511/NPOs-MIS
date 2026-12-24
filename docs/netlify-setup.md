# Put ImpactOS on Netlify

Free plan, for testing and demos. Use made-up data only until the security check (phase 10A) is done.

## 1. Get two free keys first

The live app refuses to start without them. They stop robots and password guessing.

| Service | Where | What you copy |
|---|---|---|
| Cloudflare Turnstile | Cloudflare dashboard > Turnstile > Add widget. Hostname: `app.theimpactos.in` | Site key and secret key |
| Upstash Redis | upstash.com > Create database (free, a region near Mumbai) > REST API | REST URL and REST token |

## 2. Connect GitHub

1. On netlify.com, sign up with GitHub.
2. Add new project > Import an existing project > GitHub > `NPOs-MIS`. Give access to this repository only.
3. Branch: `main`. The build settings come from `netlify.toml`.
4. **Add the keys below before you press Deploy.**

## 3. Keys

Copy the values from your `.env` file, except where a value is given here. Never put them in GitHub or in a chat.

| Name | Value |
|---|---|
| `NEXT_PUBLIC_APP_URL` | `https://app.theimpactos.in` |
| `NEXT_PUBLIC_ROOT_DOMAIN` | `theimpactos.in` |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | from `.env` |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Turnstile site key |
| `TURNSTILE_SECRET_KEY` (secret) | Turnstile secret key |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` (secret) | from Upstash |
| `SUPABASE_SERVICE_ROLE_KEY` (secret) | from `.env` |
| `ORG_COOKIE_SECRET`, `TOKEN_ENCRYPTION_KEY`, `SEND_EMAIL_HOOK_SECRET`, `AADHAAR_PEPPER` (secret) | from `.env` |
| `RESEND_API_KEY` (secret) | from `.env` |
| `EMAIL_FROM`, `RECEIPTS_FROM`, `SYNTHETIC_EMAIL_DOMAIN` | from `.env` |
| `R2_ACCOUNT_ID`, `R2_BUCKET` | from `.env` |
| `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` (secret) | from `.env` |

Tick "Contains secret values" only for the ones marked (secret). The `NEXT_PUBLIC_` ones are meant to be seen by the browser, and marking them secret can stop the build.

If you import the whole `.env` file, change `NEXT_PUBLIC_APP_URL` and `NEXT_PUBLIC_ROOT_DOMAIN` afterwards: in `.env` they point to `localhost`. Add the Turnstile and Upstash keys too, because `.env` does not have them.

If the build stops with "Secrets scanning found secrets", look at the names it lists. Ordinary settings are listed in `SECRETS_SCAN_OMIT_KEYS` in `netlify.toml`. If a real key is named, do not add it there: change that key and take it out of the code.

Google keys are not needed. The Google button stays hidden until phase 1A is built.

## 4. Domain

1. Netlify > Domain management > Add a domain > `app.theimpactos.in`.
2. Cloudflare > `theimpactos.in` > DNS > Add record: type `CNAME`, name `app`, target the `....netlify.app` address, proxy status **DNS only** (grey cloud).
3. Leave every other record and the nameservers as they are. Email depends on them.

The `....netlify.app` address shows only the sales page. Sign-in works at `app.theimpactos.in`.

## 5. Allow the new address

- **Supabase** > Authentication > URL Configuration: add `https://app.theimpactos.in/**` to the redirect URLs.
- **Cloudflare R2** > bucket `impactos-dev` > Settings > CORS policy: add `https://app.theimpactos.in` to the allowed origins, or uploads fail.

## 6. Save credits

The free plan has 300 credits a month and each publish uses 15. In Netlify, stop automatic publishing and publish by hand when a set of changes is ready. When credits run out, the site pauses until the next month.

## Known limits of the free plan

- The servers are in Ohio, USA, and the database is in Mumbai, so pages can feel slow. Choosing another region needs a paid plan.
- Timed jobs (reminder emails, photo clean-up) are not running yet. They need Inngest keys.
- `NGO-NAME.theimpactos.in` for every NGO is not automatic here.
