# ImpactOS Programs

A separate Next.js app for running NGO programs, from registering the people you serve to showing donors the change.
It is multi-tenant: one installation can host many NGOs, each seeing only its own data, and inside an NGO field staff
see only the programs and branches they are assigned. Hindi and English throughout; phone-first in the field.

## What it covers

**Program**
- **Overview**: people, services this month, activities, consent gaps, overdue services, recent registrations and
  upcoming sessions.
- **Programs**: code, dates, focus area, donors, branches, team (adding someone can also give them that program's
  access), with tabs for beneficiaries, services, activities, field photos, documents and team.
- **Beneficiaries**: two-minute registration on a phone with itemised consent (guardian consent for minors), duplicate
  checks (Aadhaar hash, name and birth year, mobile), ID cards with QR, village from the Government LGD directory,
  location history, enrolments, and a 10-section Beneficiary File (education, demographics, disability under the RPwD
  Act, employment, social benefits, medical, bank, skills, needs, placement). Medical, disability and demographic
  details need a sensitive-data permission; bank numbers are encrypted and every reveal is logged. Excel import with
  validation and undo.
- **Services**: catalogue and providers; schedule one person or many, record a service with its outcome, cancel,
  reschedule (both rows kept); group sessions with attendance (present = service recorded).
- **Activities**: camps, trainings and meetings with registered participants and counts of others.
- **Batches** *(new)*: cohorts with seats, facilitator, schedule and place; batch sessions; attendance per member;
  closing a batch marks members completed or dropped by the attendance threshold.
- **Assessments** *(new)*: build tools (scale, number, yes/no or choice questions with scores and weights, in English
  and Hindi); record baseline, midline, endline and follow-up on a phone with the score shown live; per-tool view of
  average baseline vs latest and how many people improved. Records keep the tool version.
- **Schemes and partners** *(new)*: eight central schemes are preloaded (PM-JAY, UDID, NSAP pensions, PMAY, National
  Scholarship Portal, ration card, MGNREGA, PMMVY); add State schemes, CSR and partner programs; refer one person or a
  whole camp, then track applied, approved, benefit received (with value) or rejected.
- **Follow-ups** *(new)*: one list of what is due this week from case notes, referrals and scheduled services.
- **Indicators** *(new)*: a results framework (outputs, outcomes, impact) with baseline, target, target date and
  frequency. Values can be typed in, or computed from your records for each period: people enrolled, services given,
  people reached, activities held, participants, average assessment score, share improved since baseline, scheme
  benefits received, people who completed a batch. Optional women/men split. Progress is compared with time elapsed to
  show on track, at risk or off track.
- **Milestones** *(new)*: due dates, owners, link to an indicator, overdue highlighting.
- **Case notes** *(new)*: home visits, calls, incidents and follow-ups on each person; confidential notes are visible
  only to the author and people with sensitive-data access.
- **Reports**: people reached by sex, age, caste category and disability; services; activities; PDF or Excel.

**Field media**: phone uploads with a four-box report, per-photo consent and a children flag, compression and an upload
queue that survives a dropped connection, a gallery by Program › District › Panchayat › Village, zip download with a
CSV, and an AI-improved report kept beside the staff text.

**Admin**: users (email or username logins), roles and permissions, positions, branches, services catalogue, places
(approve or merge suggested village names), activity types, problem themes, option lists, custom fields, activity log,
billing and support access. A platform console for whoever hosts many NGOs (plans, tenants, support grants).

## Requirements

Node 22, npm 11, a Supabase project (Postgres 16), Cloudflare R2 (or another S3-compatible bucket) for files, Resend
for email, Inngest for background jobs, and optionally Upstash Redis (rate limits) and a Gemini key (AI drafts).

## Setup

1. `npm ci` (with npm 11: `npx npm@11 ci`).
2. Copy `.env.example` to `.env.local` and fill it in. Set `AADHAAR_PEPPER` once, before the first registration, and
   never change it.
3. `npx supabase db reset` applies every file in `supabase/migrations`; `npx supabase test db` runs the database tests.
4. Load villages for your States: download the LGD CSVs and run
   `npx tsx scripts/import-lgd.ts --districts … --blocks … --panchayats … --villages … [--state 10]`.
5. `npm run dev`. Sign up, create the organisation, add a program and a few services, then register people.

## Scripts

`npm run dev` · `npm run build` · `npm run typecheck` · `npm run lint` · `npm test` (unit) · `npm run test:live` (sign-up against the Supabase project in `.env`; deletes its own account) · `npm run test:e2e`
(Playwright; set `E2E_SUPABASE=1` with a local Supabase) · `npm run i18n:check` · `npm run db:test`.

## How it keeps data safe

- Every table has row-level security. Field staff only ever see their own programs and branches: lists, search,
  exports, reports and computed indicators all use the same rule (`in_scope` / `beneficiary_visible`).
- Aadhaar is never stored in full for beneficiaries (last four digits plus a salted hash). Bank numbers and donor IDs
  are encrypted; revealing one needs a permission and is logged.
- Consent is itemised and versioned; withdrawing it updates every photo of that person, and only consented photos can
  be used publicly.
- Assessments, attendance, services and notes keep their history; every change is in the activity log.

## Project layout

`supabase/migrations` (schema, RLS, functions) · `supabase/tests` (pgTAP) · `src/app` (routes) · `src/features/<area>`
(schema, queries, actions, components) · `src/lib` (shared: auth, access, storage, PDF, jobs, AI, places, program
scoring and indicator helpers) · `src/messages/{en,hi}` · `tests/unit`, `tests/e2e`.

Writes go through `action()` (`src/lib/actions/action.ts`): it validates input with Zod, checks the permission and the
plan, and records the activity. Every user-facing string lives in the message files in both languages.

## Deployment

Vercel (or any Node host) for the app, Supabase for the database, R2 for files with CORS allowing `PUT` and `GET`
from your app's origins, Inngest for jobs, Resend for email. Point `app.<domain>` at the app; NGO public pages use
`<ngo>.<domain>` if you enable them.
