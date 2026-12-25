# Put ImpactOS on AWS Amplify

Hosting only, on the free Basic plan. The database and sign-in stay on Supabase, files on Cloudflare R2, emails on Resend. Use made-up data only until the security check (phase 10A) is done.

Button names in AWS can differ slightly from the ones here.

## 1. Get two free keys first

The live app refuses to start without them. Skip this if you already made them for Netlify: use the same ones.

| Service | Where | What you copy |
|---|---|---|
| Cloudflare Turnstile | Cloudflare dashboard > Turnstile > Add widget. Hostname: `app.theimpactos.in` | Site key and secret key |
| Upstash Redis | upstash.com > Create database (free, a region near Mumbai) > REST API | REST URL and REST token |

## 2. Create the app

1. Sign in to AWS. At the top right, change the region to **Asia Pacific (Mumbai) ap-south-1**. Do this first: the app stays in the region where it was created.
2. Search for **Amplify** and open the new **AWS Amplify** (not "Amplify Hosting", which supports only Next.js 12 to 15).
3. **Create app > Deploy from GitHub**. Install Amplify on GitHub, choose **Only select repositories**, and pick `NPOs-MIS`.
4. Branch: `main`. App name: `impactos`. Root directory: `./`. Framework: Next.js.
5. Leave the build commands as they are. They come from `amplify.jsonc`.
6. Do **not** add a backend, a database or authentication.
7. Add the keys from step 3, and only then press **Create and Deploy**.

## 3. Keys

Under **Environment variables**, for the **production** environment. Copy the values from your `.env` file, except where a value is given here. Never put them in GitHub or in a chat.

| Name | Value |
|---|---|
| `NEXT_PUBLIC_APP_URL` | `https://app.theimpactos.in` |
| `NEXT_PUBLIC_ROOT_DOMAIN` | `theimpactos.in` |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | from `.env` |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Turnstile site key |
| `TURNSTILE_SECRET_KEY` (secret) | Turnstile secret key |
| `UPSTASH_REDIS_REST_URL` | from Upstash |
| `UPSTASH_REDIS_REST_TOKEN` (secret) | from Upstash |
| `SUPABASE_SERVICE_ROLE_KEY` (secret) | from `.env` |
| `ORG_COOKIE_SECRET`, `TOKEN_ENCRYPTION_KEY`, `SEND_EMAIL_HOOK_SECRET`, `AADHAAR_PEPPER` (secret) | from `.env` |
| `RESEND_API_KEY` (secret) | from `.env` |
| `EMAIL_FROM`, `RECEIPTS_FROM`, `SYNTHETIC_EMAIL_DOMAIN` | from `.env` |
| `R2_ACCOUNT_ID`, `R2_BUCKET` | from `.env` |
| `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` (secret) | from `.env` |

- Mark as **Secret** only the ones marked (secret). A secret cannot be read back later, so keep your own copy.
- Do not upload the whole `.env` file: it has `localhost` addresses and keys the app does not need online, such as `VERCEL_API_TOKEN`.
- All names and values together must stay under 4 KB. This list is about 1.5 KB.
- After changing a key, deploy again. The change does nothing until then.

## 4. Domain

The `....amplify.app` address shows only the sales page. Sign-in works at `app.theimpactos.in`, so connect it after the first deployment succeeds.

1. Amplify > your app > **Domains > Add custom domain** > `app.theimpactos.in`.
2. Choose **Manually managed**. Do not choose "Amplify managed": it asks you to change nameservers.
3. Target: **Connect to an environment > production**. Amplify then shows the DNS records to add.
4. In **GoDaddy** > `theimpactos.in` > DNS:
   - Edit the `app` CNAME, which points to `theimpactos.netlify.app`, and give it the address Amplify shows.
   - Add the certificate CNAME that Amplify shows, and the TXT record if it shows one. GoDaddy adds `.theimpactos.in` by itself, so leave that ending out of the name.
5. Leave `@`, `www`, every other record and the nameservers as they are. The sales website on Vercel depends on them.

## 5. Allow the new address

- **Supabase** > Authentication > URL Configuration: add `https://app.theimpactos.in/**` to the redirect URLs.
- **Supabase** > Authentication > Hooks: if the email hook is on, its address must be `https://app.theimpactos.in/api/auth/email-hook`.
- **Cloudflare R2** > bucket `impactos-dev` > Settings > CORS policy: add `https://app.theimpactos.in` to the allowed origins, or uploads fail.

## 6. Stay free

- **Amplify plan** page: it must say **Basic**. Basic never bills for Amplify; it pauses when a limit is reached.
- Every push to `main` deploys. To push without deploying, put `[skip amplify]` in the commit message.
- Builds and pages share 5 hours of processor time a month.
- Turn off automatic publishing in Netlify, or each push also uses Netlify credits.
- AWS > Budgets > Create budget > Zero spend budget, to get an email if anything is charged.
- A new AWS account's free plan ends after 6 months. Upgrade the **account** to Paid before that, or AWS suspends it. Amplify itself can stay on Basic.

## Known limits

- `NGO-NAME.theimpactos.in` is not automatic. Each address is added one by one, up to 100 for one app.
- Timed jobs (reminder emails, photo clean-up) are not running yet. They need Inngest keys.
