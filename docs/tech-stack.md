# ImpactOS technology plan

Prices were read from each company's own website on 18 December 2026. They are in US dollars, before tax, and can change.

## Decision, 18 December 2026

**For now:** Supabase for the database and sign-in, Cloudflare R2 for files, Resend for email. The app runs on your computer, with Vercel for online previews.

**Later, when the app is nearly ready for production:** decide whether to move hosting and the domain to Cloudflare. Section 3 has the comparison and the trial to run first. Until then, avoid code that works only on Vercel, so the move stays possible.

## 1. The short answer

Build on this project (`impactos-programs`). Its foundation already fits ImpactOS: many NGOs in one installation, roles, branches, Hindi and English, tests, and a super dashboard. The database is designed again from the mock ([database-plan.md](database-plan.md)). Put the new screens from the mock on top, and bring in logic from Accounts-Recorder and Storage-Manager module by module.

| Layer | Choice | In this project now? |
|---|---|---|
| App | Next.js 16, React 19, TypeScript | Yes |
| Design | Tailwind CSS 4, Radix UI, Lucide icons, IBM Plex Sans | Yes, needs the mock's look |
| Forms | React Hook Form and Zod | Yes |
| Tables and charts | TanStack Table, Recharts | To add |
| Domain, DNS and SSL | Decide before production | Nameservers are at GoDaddy now |
| Database | Supabase Postgres, Mumbai | Yes, needs a new Supabase project |
| Sign-in | Our own Google sign-in, plus email and password, with Supabase sessions | Change needed: Google currently goes through Supabase |
| Files | Cloudflare R2 | Yes |
| Email | Resend | Yes |
| Background jobs | Inngest | Yes |
| PDF and Excel | React PDF, `write-excel-file`, `read-excel-file` | Yes |
| Hosting | Vercel for now. Cloudflare Workers is the later option | To set up |
| Errors, abuse protection | Sentry, Upstash, Cloudflare Turnstile | Yes |
| Tests | Vitest, Playwright, Supabase database tests | Yes |

"Yes" means the code or package is there. I have not run every part against live services.

## 2. Development and production

| | Development | Staging (testing) | Production |
|---|---|---|---|
| Used by | You, on your computer | You and a few testers | The NGOs |
| App | `npm run dev` | Vercel preview | Decide later: Vercel Pro or Cloudflare Workers Paid |
| Address | `localhost:3000` | Free `vercel.app` address | `theimpactos.in` and `*.theimpactos.in` |
| Database | Free Supabase project 1 | Free Supabase project 2 | Supabase Pro, Mumbai |
| Files | R2 bucket `impactos-dev` | `impactos-staging` | `impactos-prod` |
| Email | To your own address only | To testers only | Resend, from `theimpactos.in` |
| Google sign-in | Google client for testing | Same testing client | Separate production client |
| Data | Made up | Made up | Real |

How to set up an R2 bucket, its CORS policy and keys, and how to move files to another Cloudflare account: [cloudflare-r2-setup.md](cloudflare-r2-setup.md).

**Rules**
- Never copy real beneficiary or donor data into development or staging.
- Each environment has its own keys. Keys live in `.env.local` and the hosting settings, never in git or chat.
- The database changes only through numbered files in `supabase/migrations`, never by hand in the dashboard.
- Every change goes: your computer, then automatic tests on GitHub, then staging, then production.

**Your computer:** Node 22 is installed. This project needs npm 11 and you have npm 10. Docker isn't installed, so use the free online Supabase project for development. The database tests already run on GitHub, where Docker is available.

## 3. Later option: how much can Cloudflare do?

| Work | Cloudflare service | Use it? | Free plan |
|---|---|---|---|
| Domain, DNS, SSL | Cloudflare DNS | Possible later | Free, including `*.theimpactos.in` |
| Hosting | Workers | Possible later, after the trial | 100,000 requests a day, 10 ms of processing per request |
| Photos and files | R2 | Yes | 10 GB |
| Bot protection | Turnstile | Yes, already in the code | Free |
| Timed jobs and queues | Cron Triggers, Queues | Later, if we drop Inngest | Limited free use |
| Email | Email Service | Not yet, keep Resend | Only to addresses you have verified |
| **Database** | **D1** | **No, keep Supabase** | 5 GB in total |
| **User accounts and sign-in** | No ready match for our needs | **No, keep Supabase** | |

### Why not D1 for the database
D1 is a good database, but it is SQLite, not Postgres. Our code depends on Postgres:

| In this project now | With D1 |
|---|---|
| 189 security rules that stop one NGO seeing another's data | D1 has no row-level security. Every query in the app would need its own check, and one missed check could leak data |
| 80 tables, about 90 database functions and 67 triggers | Must be rewritten and tested again |
| Supabase sign-in, sessions and invites | Must be replaced |
| Accounts-Recorder and Storage-Manager logic, also on Supabase | Must be rewritten too |

One D1 database for each NGO would separate the data, but every change would then have to run on every database, and the super dashboard would have to read all of them.

D1 would save the $25 Supabase fee. It isn't worth that for donor, beneficiary and money records.

### What to know about Workers hosting
- **Next.js support is new.** Cloudflare recommends a tool called vinext, which supports our `proxy.ts` file but is still in beta. The other tool, OpenNext, supports Next.js 16, with experimental support for `proxy.ts`. OpenNext doesn't promise full Windows support.
- **The free plan is for trying things.** Each request gets 10 ms of processing. Cloudflare says pages with sign-in and server rendering typically use 10 to 20 ms, so some will fail, and PDFs need more. Daily development isn't affected, because it runs on your computer.
- **The $5 plan removes that limit,** so use it once testers need a reliable staging site.
- **Some code must change:** PDF fonts are read from disk, which must be adapted for Workers.

### The trial, before moving to Cloudflare
Put the current app on Workers and check six things: sign-in, client addresses, a PDF receipt with Hindi text, an Excel file, a photo upload and background jobs. If any of them can't be made reliable, host on Vercel Pro in Mumbai at $20 a month. The rest of this plan stays the same.

### Other choices
- **One app, not seven.** Each module is a folder in the same app and database. A donation can then reach Finance in one safe step.
- **No separate API server, microservices or mobile app yet.** The app works in a phone browser.
- **Not your own server.** You would handle security updates, backups and night-time failures yourself.

## 4. How the important parts work

### Google sign-in (ours, not Supabase's)
1. Every address sends the person to one fixed address, `auth.theimpactos.in`, because Google needs an exact return address.
2. Our server completes the Google step, with the standard checks (state, PKCE and nonce).
3. The Google ID token goes to Supabase with `signInWithIdToken`, which creates the session. Row-level security then works normally.
4. The person returns to their NGO's address with a one-time code that expires quickly.

Google shows our own address instead of a `supabase.co` address, without Supabase's $10 a month custom domain. Only invited people get in. A Google account alone gives no access.

### Keeping each NGO's data separate
- Every table has an organisation ID and row-level security.
- Access is checked in this order: plan, module switched on, person has the module, then branch or project.
- Automatic tests try to read another NGO's data on every change. A failing test blocks the release.

### Money
- Amounts use exact decimals.
- Linked steps, such as "claim paid" and "entry added", happen in one database transaction, so both happen or neither does.
- Receipt and voucher numbers come from the database.
- Exported entries are locked, as in the mock.

### Photos
- The phone shrinks the photo, then uploads directly to R2 through a short-lived link.
- Uploads wait and retry when the connection drops. This project and Storage-Manager already do this.
- All files are private and open through links that expire.

### Backups
- Supabase Pro keeps daily backups for 7 days. They don't include photos in R2.
- A nightly job should also save an encrypted database copy to a separate R2 bucket, with a weekly copy of new photos.
- Practise a full restore before the first real NGO, then every three months.

## 5. Monthly cost

| Service | While building | First live NGO | Busier (many NGOs) |
|---|---|---|---|
| Cloudflare DNS and SSL | $0 | $0 | $0 |
| Hosting: Workers (Vercel Pro is $20 to $40) | $0 | $5 | $5 to $15 |
| Supabase | $0 | $25 | $30 |
| Cloudflare R2 | $0 (10 GB free) | $0 to $2 | about $9 for 500 GB |
| Resend | $0 (3,000 a month, 100 a day) | $0 | $20 (50,000 a month) |
| Inngest | $0 (50,000 runs) | $0 | $0, or from $99 above the limit |
| Sentry | $0 | $0 | $29 |
| Upstash | $0 | $0 | $0 to $10 |
| **Total** | **$0** | **about $30 to $32** | **about $93 to $113, without paid Inngest** |

With Vercel instead of Workers, the first live NGO costs about $45 to $47.

The busier column is my estimate, not a quote. Domain renewal, tax, online payment fees, SMS, WhatsApp and AI are extra.

**Limits that matter**
- Free Supabase projects pause after a week without activity and have no backups. Never keep real data there.
- Cloudflare may ask for a payment card to turn on R2, even within the free amount.
- R2 storage rises from $0.015 to $0.0185 per GB in 2027. This table uses the new price.
- If Inngest nears its free limit, move simple timed jobs to Cloudflare Cron Triggers and Queues.
- Second-by-second database recovery costs from $100 a month. Consider it when many NGOs depend on the app.

## 6. What to reuse

| Module | Start from |
|---|---|
| Sign-in, roles, branches, users, super dashboard | This project |
| Program | This project |
| Finance, claims, Tally | Accounts-Recorder logic, rebuilt for many NGOs |
| Marketing photos, calendar, stories | Storage-Manager logic, rebuilt for many NGOs |
| Fundraising, Human Resources, Governance | New, from the mock |

Accounts-Recorder uses Next.js 15 and Tailwind 3, and this project uses Next.js 16 and Tailwind 4. Bring over its rules, calculations and tests, not its screens. Every copied table needs an organisation ID and security tests first.

## 7. Add later, only when needed

| Need | Choice | When |
|---|---|---|
| Online payments | Razorpay | Clients or donors ask. Start with a UPI QR code |
| WhatsApp messages | WhatsApp Business API | After the free share button proves useful |
| AI writing help | A paid AI service, as a Premium option | After the MVP |
| Full offline use | Installable web app first, then a mobile app | Field workers are blocked without it |
| Faster search and reports | Postgres search and summary tables first | Pages become slow |

## 8. Set-up order

1. Create a free Cloudflare account and the development R2 bucket.
2. Create two free Supabase projects in Mumbai, for development and staging.
3. Create a Google Cloud project and a testing sign-in client.
4. Update to npm 11, then get the existing tests passing.
5. Replace the current Google button with our own sign-in flow.
6. Apply the mock's menu, Home and design.
7. Build Finance.
8. Add `theimpactos.in` to Resend.
9. Near production: run the Cloudflare trial, then choose the hosting and where DNS lives.
10. Before real data: start the paid plans, create the production projects, set up backups and practise a restore.

**If you move DNS to Cloudflare:** the domain can stay registered at GoDaddy. Only its nameservers change. Copy every existing record into Cloudflare first, especially email records, or email can stop working.

**Addresses:** free SSL covers one level, such as `orgname.theimpactos.in`. It doesn't cover `orgname.staging.theimpactos.in`, so staging uses the free `vercel.app` address.

## 9. Sources

- [Supabase pricing](https://supabase.com/pricing), [regions](https://supabase.com/docs/guides/platform/regions), [backups](https://supabase.com/docs/guides/platform/backups), [compute sizes](https://supabase.com/docs/guides/platform/compute-and-disk), [Google sign-in](https://supabase.com/docs/guides/auth/social-login/auth-google)
- Cloudflare: [Next.js on Workers](https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/), [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/) and [limits](https://developers.cloudflare.com/workers/platform/limits/), [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/) and [limits](https://developers.cloudflare.com/d1/platform/limits/), [Email Service pricing](https://developers.cloudflare.com/email-service/platform/pricing/), [SSL coverage](https://developers.cloudflare.com/ssl/edge-certificates/universal-ssl/limitations/)
- [OpenNext for Cloudflare](https://opennext.js.org/cloudflare)
- [Vercel Pro](https://vercel.com/docs/plans/pro-plan), [terms](https://vercel.com/legal/terms), [regions](https://vercel.com/docs/regions), [wildcard domains](https://vercel.com/docs/platforms/multi-tenant-platforms/configuring-domains)
- [Cloudflare R2 pricing](https://developers.cloudflare.com/r2/pricing/), [Resend pricing](https://resend.com/pricing), [Inngest pricing](https://www.inngest.com/pricing), [Sentry pricing](https://sentry.io/pricing/), [Upstash pricing](https://upstash.com/pricing/redis)
- Google's exact return addresses: [WorkOS explanation](https://workos.com/blog/google-oauths-strict-redirect-uri-matching)
