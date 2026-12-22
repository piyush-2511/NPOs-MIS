# ImpactOS build phases

How the app's code will be written, in order. The design to follow is [the mock](mockups/impactos-app-mock.html), the technology is in [tech-stack.md](tech-stack.md), and the new database is in [database-plan.md](database-plan.md).

## 1. Where we start

Checked on 18 December 2026: all 112 unit tests pass and the type check is clean. The browser tests, the database tests and a live Supabase project were not run.

**The database starts from scratch.** The old SQL doesn't match the mock, so old pages need to be connected to new tables or rebuilt in their phase.

| Module in the mock | Code today | Work left |
|---|---|---|
| Sign-in, users, roles, branches | Built for the old tables | Connect to the new tables, our own Google sign-in, modules per person |
| Menu, layout, design | Built in an older design | Change to the mock |
| Program | Pages built for the old tables | Rebuild on the new tables, reusing parts |
| Marketing | Upload and gallery built for the old tables | Connect to the new tables, then review, storage, calendar, stories |
| Finance | Nothing here; logic is in Accounts-Recorder | Build |
| Fundraising | Nothing | Build |
| Human Resources | Nothing | Build |
| Governance | Nothing | Build |
| Super dashboard | Built in an older design | Later |

## 2. Rules for every phase

**Each feature uses the same files,** as the project does now:

```
supabase/migrations/00NN_name.sql        tables, security rules, database functions
supabase/tests/00NN_name.test.sql        proves one NGO can't see another's data
src/features/<feature>/schema.ts         form rules
src/features/<feature>/queries.ts        reading data
src/features/<feature>/actions.ts        saving data, with permission checks
src/features/<feature>/components/       tables, forms, dialogs
src/app/(app)/<module>/<page>/page.tsx   the page
src/messages/en/<module>.json            English text
src/messages/hi/<module>.json            Hindi text
src/config/modules.ts                    switches the page on in the menu
tests/unit, tests/e2e                    calculations and full journeys
```

**A part is finished when:**
1. It matches the mock on desktop and phone, in light and dark.
2. Type check, lint, language check and all tests pass.
3. The database test proves that another NGO, and a person without the module, can't read or change the data.
4. You have tried it and said yes.

**Other rules**
- Build one part at a time, such as 3A, then 3B. Each part is one reviewable change.
- A migration that has been applied is never edited. A new one is added.
- A menu item appears only when its page works.
- Sample data only, until the go-live checks in phase 10 are done.

## 3. The phases at a glance

| Phase | What you get | Depends on |
|---|---|---|
| **0. Set-up** | Your accounts and the new database foundation | Your accounts |
| **1. Sign-in and staff access** | Google sign-in, invite staff, choose their modules | 0 |
| **2. Design and menu** | The mock's look, menu, top bar and Admin pages | 1 |
| **3. Finance** | Entries, claims, budgets, reports, Tally | 2 |
| **4. Program** | All Program pages on the new tables | 2 |
| **5. Fundraising** | Donors, donations, receipts | 3 |
| **6. Marketing** | Photo review, storage, calendar, stories | 4 |
| **7. Human Resources** | Employees, induction, attendance, leave, payroll | 3 |
| **8. Governance** | Board, meetings, policies, filings, readiness | 2 |
| **9. Home and dashboards** | Design 3 with the impact carousel, and all charts | 3 to 8 |
| **10. Go-live** | Security check, backups, hosting, real data | The modules you want to launch |
| **11. Clients** | Super dashboard, plans, client addresses | 10 |

You can go live before every module is finished. For example, do phase 10 after phase 5 and launch with Program, Finance and Fundraising.

---

## Phase 0. Set-up

| Part | Work | Files |
|---|---|---|
| 0A | You create the Supabase, R2, Google and Resend accounts and fill in the keys | `.env.local` (yours, never shared) |
| 0B | Sign-up, NGO set-up, sign-in, password reset and invitations on the new tables; full-access admins also enter a code sent by email (done and tested; not committed) | `src/features/auth/actions.ts`, `src/lib/auth/service-error.ts`, `src/messages/*/auth.json`, its test |
| 0C | Replace the old SQL with the new foundation tables and their tests | `supabase/migrations/0001_helpers.sql` to `0007_beneficiaries.sql` (done: applied to `impactos-dev`, 98 checks pass) |
| 0D | Hide pages that still need the old tables, and create new database types (done: a page opens once it is marked `built`; old pages use `src/lib/legacy/` until they are reconnected) | `src/config/modules.ts`, `src/proxy.ts`, `src/lib/supabase/database.types.ts` |
| 0E | Add a sample NGO and staff | `supabase/seed.sql`, `scripts/seed-demo.ts` |

**Done when:** you can sign up, create an NGO and sign in on the new database.

## Phase 1. Sign-in and staff access

| Part | Work | Main files |
|---|---|---|
| 1A | Our own Google sign-in, with a Supabase session | `src/lib/auth/google.ts`, `src/app/api/auth/google/start/route.ts`, `src/app/api/auth/google/callback/route.ts`, `GoogleButton.tsx` |
| 1B | Modules for each person, checked in the database and on the server (done) | `src/lib/authz/`, `src/lib/actions/action.ts` |
| 1C | Admin, Users: invite by email, add someone without email, choose role, modules and branches, switch off, reset password (done and tested; not committed) | `0008_staff_access.sql`, `src/features/staff/`, `src/app/(app)/admin/users/page.tsx` |
| 1D | "Not switched on for you" page (done) | `src/app/(app)/no-access/page.tsx` |

**Done when:** a person with only Finance sees only Finance, even if they type another page's address.

## Phase 2. Design and menu

| Part | Work | Main files |
|---|---|---|
| 2A | Colours, font and theme from the mock (done) | `src/app/globals.css`, `src/components/ui/` |
| 2B | Side menu that opens one module at a time, the top bar, and the sign-in screen (done) | `src/config/modules.ts`, `src/components/shell/`, `src/app/(auth)/layout.tsx` |
| 2C | Shared list page, search box, side panel and form style (done). The form in steps is made in phase 4, where it is first used | `src/components/patterns/` (`DataTable`, `PageHead`, `SearchForm`, `SidePanel`, `Form`) |
| 2D | Flash updates icon and its Admin page (done) | `0009_admin_pages.sql`, `src/features/flash-updates/` |
| 2E | Admin: organisation details, branches, departments, roles, and the parameters pages where the admin sets types, lists, fields, tabs and numbering (done) | `src/features/organisation/`, `src/features/roles/`, `src/features/parameters/` |
| 2F | Simple Home with module tiles, replaced in phase 9 (done) | `src/app/(app)/home/page.tsx`, `src/features/home/` |

Left for later: the NGO's logo (needs file upload, phase 4) and receipt numbers (donations).

**Done when:** sign-in, Home and the Admin pages work in the new design.

## Phase 3. Finance

Logic comes from Accounts-Recorder. Every table gets an organisation ID and security tests.

| Part | Work | Main files |
|---|---|---|
| 3A | Categories, payment sources, finance settings, and a basic program list | `0010_programs.sql`, `0011_finance_setup.sql`, `src/features/finance-setup/` |
| 3B | Income and expenses, bills, review and approval, duplicate and missing-bill checks | `0012_finance_entries.sql`, `src/features/finance-entries/` |
| 3C | Expense claims: claim, supervisor, admin, pay, send back | `0013_expense_claims.sql`, `src/features/claims/` |
| 3D | Program budgets, heads and utilisation report | `0014_budgets.sql`, `src/features/budgets/` |
| 3E | Reports, with Excel, CSV and PDF | `0015_finance_reports.sql`, `src/features/finance-reports/` |
| 3F | Tally export, locking, unlocking, voucher numbers | `0016_tally_export.sql`, `src/features/tally/`, `src/lib/finance/tally.ts` |
| 3G | Finance dashboard | `src/features/finance-dashboard/`, `src/app/(app)/finance/page.tsx` |

**State on 20 December 2026:** 3A to 3G are built and tested on `impactos-dev`, not committed. A claim was taken from bill to payment to report to Tally file in a real browser. For the same 400 sample entries, the Tally files have the same contents as those of Accounts-Recorder.

- **Not tried:** importing a file into a real Tally Prime company.
- **Bills in Cloudflare R2:** tested on 22 December 2026. Bills go straight from the browser to the bucket and open through short-lived addresses. Files saved on the computer before then still open while developing. The live address must be added to the bucket's CORS policy.
- **Left for later:** emails about claims (people get a notice under the bell), and deleting a whole NGO, which must remove claims and entries before files.

Entries keep a link to where they came from, so donations, claims, salaries and fees can add entries later without changing the tables.

**Done when:** a claim goes from bill to payment to report to Tally file, and the totals match Accounts-Recorder for the same sample data.

## Phase 4. Program

The old pages can't be used as they are, because their tables don't match. Useful parts are kept.

| Part | Work | Main files |
|---|---|---|
| 4A | Programs list and program page, with money used | `src/features/program-list/` |
| 4B | Beneficiaries: individual, school and village, with the full file | `0017_places.sql`, `0018_beneficiary_programs.sql`, `src/features/beneficiary-file/`, `place-list/` |
| 4C | Services, sessions, providers, and the batch tables they need | `0019_batches.sql`, `0020_services.sql`, `src/features/service-work/` |
| 4D | Batches and their services, sessions and assessments | `0021_assessments.sql`, `src/features/batch-work/`, `assessment-forms/` |
| 4E | Camps and external programs | `0022_camps_external.sql`, `src/features/camps/`, `external-programs/` |
| 4F | Goal sheets | `0023_goals.sql`, `src/features/goal-sheets/` |
| 4G | Placement: recruiters and opportunities | `0024_placement.sql`, `src/features/placement/` |
| 4H | Program reports and three dashboards | `0025_program_reports.sql`, `src/features/program-reports/`, `program-dashboards/` |

Indicators, milestones, case notes and follow-ups were in the old app but aren't in the mock. They're left out, and can be added later.

**Done when:** a beneficiary can be registered, given a service and found in a report.

**State on 22 December 2026:** 4A to 4H are built, tested and committed. In a real browser, a throwaway NGO registered a beneficiary, gave a service and found it on the dashboard and in the Excel report. The NGO was then deleted. Database tests `0001` to `0006` pass (306 checks) on a fresh database with every migration, and so do 166 unit tests, the Hindi text check, lint and the build.

Still to do: the old folders `src/features/{beneficiaries,services,batches,assessments,places}` are no longer used by Program pages and can be removed once nothing else imports them.

## Phase 5. Fundraising

| Part | Work | Main files |
|---|---|---|
| 5A | Donors: list, form, file, PAN kept encrypted. Donor as funder of programs and camps | `0026_donors.sql`, `src/features/donors/` |
| 5B | Donations, other currencies, status changes, automatic Finance entry | `0027_donations.sql`, `src/features/donations/` |
| 5C | Numbered PDF receipts in Hindi and English, sent by email | `0028_receipts.sql`, `src/lib/pdf/templates/DonationReceipt.tsx`, `src/lib/email/templates/ReceiptEmail.tsx` |
| 5D | Donations of goods, donor to beneficiary links, engagement | `0029_donor_links.sql`, `src/features/in-kind/`, `donor-links/`, `engagements/` |
| 5E | Donation summary and donor reports | `src/features/donor-reports/` |

**Rules**

- A donation goes to Finance when its status behaves as "received", and leaves it again when the money turns out not to be there. After the Tally export it can no longer change.
- A valid receipt locks the amount. To correct it, cancel the receipt and give a new one. A cancelled receipt keeps its number.
- Receipts have three number series: Indian, foreign (FCRA) and goods.
- The tax wording and the cash limit are settings, not code. From April 2026 the Income-tax Act, 2025 replaced section 80G with section 133, and Forms 10BD and 10BE with Forms 113 and 114.

**Done when:** a donation gives a correct receipt and one Finance entry. Your CA must approve the receipt wording before real use.

**State on 22 December 2026:** 5A to 5E are built and tested, migrations `0026` to `0029` are on `impactos-dev`, and it is committed. In a real browser, a throwaway NGO added a donor, recorded a donation, got one Finance entry and a numbered receipt in both languages, and emailed it. When the payment failed, the receipt was cancelled and the Finance entry went away. The NGO was then deleted. Database tests `0001` to `0007` pass (383 checks), and so do 180 unit tests, the Hindi text check, lint and the build.

Not tried in the browser: saving a PAN, a foreign donation, and choosing a donor as funder of a program or camp. The CA has not approved the wording yet.

## Phase 6. Marketing

Logic comes from Storage-Manager.

| Part | Work | Main files |
|---|---|---|
| 6A | Upload from the phone with a queue, gallery, download as folders | `0030_photos.sql`, `src/features/photos/`, `src/lib/media/` |
| 6B | Photo review: approve, reject with a reason, many at once | `src/features/photos/components/ReviewBoard.tsx` |
| 6C | Storage use, limits, trash for 30 days | `0031_media_storage.sql`, `src/features/media-storage/`, `src/lib/jobs/functions/purge-photos.ts` |
| 6D | Content calendar and special days | `0032_content_posts.sql`, `src/features/content-calendar/` |
| 6E | Stories and campaigns | `0033_stories.sql`, `src/features/stories/` |
| 6F | Marketing dashboard and "Show on Home" | `src/features/marketing-dashboard/`, `src/features/home/components/HomeCarousel.tsx` |

**Rules**

- A photo may be used only if it is approved, has consent and shows no children. The database works this out (`photos.usable`) and checks every use.
- When a photo can no longer be used, it leaves planned posts, stories and Home by itself. Published posts keep it on record and show a warning.
- When a beneficiary in a photo withdraws the consent to use photos, the photo loses its consent as well.
- Every file counts towards the storage limit. New photos stop at 95%, so there is room for bills.
- Nothing is published from the app. People post on each platform themselves.

**Done when:** a photo without consent, or one that shows children, can't be used in a post, story or on Home.

**State on 22 December 2026:** 6A to 6F are built and tested, migrations `0030` to `0033` are on `impactos-dev`. In a real browser, a throwaway NGO uploaded photos to Cloudflare R2, reviewed them, planned a post and put a photo on Home. When the beneficiary withdrew the consent, the photo left Home and the post. The NGO and its files were then deleted. Database tests `0001` to `0008` pass (452 checks), and so do 191 unit tests.

Not tried: the nightly job that empties the trash (it needs Inngest on the live server; "Delete for good" uses the same code), uploading without internet on a real phone, and a full storage.

## Phase 7. Human Resources

| Part | Work | Main files |
|---|---|---|
| 7A | Employees, papers, ID card. Bank and ID numbers are encrypted, and salary has its own permission | `0034_employees.sql`, `src/features/employees/` |
| 7B | Induction in 9 steps, with save and continue, and app login at the end | `0035_inductions.sql`, `src/features/inductions/` |
| 7C | Holidays, leave types, leave requests and balances | `0036_leave.sql`, `src/features/leave/` |
| 7D | Attendance and monthly register | `0037_attendance.sql`, `src/features/attendance/` |
| 7E | Payroll, payslips, Finance entry | `0038_payroll.sql`, `src/features/payroll/`, `src/app/api/payslips/`, `src/lib/pdf/templates/Payslip.tsx` |
| 7F | Volunteers, activities, assessments | `0039_volunteers.sql`, `src/features/volunteers/` |
| 7G | HR dashboard, and "My work" for every employee: own leave, attendance and payslips | `0040_hr_people.sql`, `src/features/hr-dashboard/`, `src/app/(app)/me/` |

**Done when:** a new person goes from induction to first payslip. Your CA must confirm PF, ESI and TDS rules before real payroll.

**Rules**

- The database calculates the payroll, not the page. An approved payroll is locked. To change it, someone puts it back to draft and gives a reason.
- Days before joining, after leaving, absent days and unpaid leave lower the pay. Days nobody marked count as worked.
- PF and ESI rates and limits have a start month and are changed in HR Settings. TDS and professional tax are typed for each person; the app does not work them out.
- Paying happens at your bank. The app records it and writes one expense in Finance. PF, ESI and tax are entered in Finance when you pay them to the offices.
- An employee sees only their own data in "My work". Salary and bank details need their own permission.

**State on 22 December 2026:** 7A to 7G are built and tested, migrations `0034` to `0040` are on `impactos-dev`. In a real browser, a throwaway NGO took a new person through the 9 steps to an app login, leave, one absent day, a payroll that matched the hand calculation, the Finance entry and an emailed payslip in English and Hindi. The NGO and its files were then deleted. Database tests `0001` to `0009` pass (550 checks), and so do 196 unit tests.

Not tried: a payroll for many people at once, and photos on the ID card.

## Phase 8. Governance

| Part | Work | Main files |
|---|---|---|
| 8A | Board and association members | `0041_board_members.sql`, `src/features/board/`, `association-members/` |
| 8B | Meetings, attendance, minutes, resolutions | `0042_meetings.sql`, `src/features/meetings/`, `resolutions/` |
| 8C | Policies and declarations | `0043_policies.sql`, `0046_policy_text.sql`, `src/features/policies/`, `src/app/(app)/policies/` |
| 8D | Registrations, filings, reminder emails | `0044_compliance.sql`, `src/features/registrations/`, `filings/`, `src/lib/jobs/functions/compliance-reminders.ts` |
| 8E | NGO readiness and overview | `0045_readiness.sql`, `src/features/readiness/`, `governance-overview/` |

**Done when:** signed minutes can't be changed, and an overdue filing shows on the overview.

**Rules**

- Signed minutes are locked for everybody, also for the server. That covers the meeting, its attendance, its resolutions and the text. Only the follow-up of a resolution stays open.
- Minutes can be signed only when enough people were present. The percentages are in Governance Settings and must match your own trust deed or bylaws.
- A membership fee also becomes income in Finance, where it waits for approval like any other entry.
- People accept one version of a policy. Another file, or another summary when there is no file, needs a new version, and then everyone accepts again.
- Reminders go out at 7:30 in the morning: filings 30, 7 and 1 days before and every week when late, registrations 180, 90, 30 and 7 days before, policies 30 days before the review. Each person gets one email with everything.
- The app does not know the legal due dates. Your CA must confirm every date and form number.

**State on 22 December 2026:** 8A to 8E are built and tested, migrations `0041` to `0046` are on `impactos-dev`. In a real browser, a throwaway NGO planned a meeting, sent the notice, took attendance, passed a resolution and signed the minutes. After that every change was refused, for the admin and for the server key. An overdue filing showed on the overview and left it when it was filed. The reminder job was run by hand and sent one email, and nothing the second time. The NGO was then deleted. Database tests `0001` to `0010` pass (649 checks), and so do 201 unit tests.

Not tried: the reminder job on its own timer (it needs the Inngest keys on the live server), a general meeting with hundreds of members, and uploading a certificate or policy file in the new forms.

## Phase 9. Home and dashboards

| Part | Work | Main files |
|---|---|---|
| 9A | Impact carousel with approved photos | `src/features/home/components/ImpactCarousel.tsx` |
| 9B | Finance box and module boxes, only for modules the person has | `src/features/home/` |
| 9C | Overview dashboard | `0047_home_dashboard.sql`, `src/features/dashboard/` |
| 9D | Search across all modules | `src/features/search/` |

**Done when:** every number on Home matches its module page.

**Rules**

- A number on Home or on the dashboard is counted by the same rule as its module page, and it links to that page with the same dates. When a rule changes, change it in one place.
- The big numbers on the carousel (beneficiaries, services, programs) are for the whole NGO, and every member sees them. All other numbers follow the person's modules, branches and permissions.
- Only approved photos with consent, showing no children, can be on Home. Marketing chooses them with "Show on Home".
- Search shows only pages and records the person may open. The database checks this too. The "/" key opens it.
- "This financial year" starts in the month set for the NGO.

**State on 22 December 2026:** 9A to 9D are built and tested, migration `0047` is on `impactos-dev`. In a real browser, a throwaway NGO's Home and all 19 dashboard numbers for the financial year were compared with their module pages, and they matched. A field worker with one module and one branch saw only their own numbers and records. Phone width and the dark theme were checked. The NGO and its files were then deleted. Database tests `0001` to `0011` pass (685 checks), and so do 212 unit tests.

Not tried: Home of a brand-new NGO with no records, and search in an NGO with many thousands of records (part of 10B).

## Phase 10. Go-live

| Part | Work |
|---|---|
| 10A | Try to break access between NGOs, branches and modules; fix what is found |
| 10B | Check speed on a cheap phone and a slow connection |
| 10C | Choose the hosting: Vercel Pro, or the Cloudflare trial |
| 10D | Create the production accounts, domain and email |
| 10E | Nightly backups and one practised restore |
| 10F | Import Ambedkar Foundation's data and check the totals |
| 10G | Privacy notice, terms and short Hindi guides |

**Done when:** Ambedkar Foundation uses it for one full month without Excel for the launched modules.

## Phase 11. Clients

Super dashboard in the new design, Starter, Growth and Premium plans, switching modules on for each client, billing, support, and `orgname.theimpactos.in`. Some old code can be reused. It gets its own plan when phase 10 is done.

## 4. How we work on each part

1. You say "start 3A".
2. I write the database file and its tests, then the form rules, saving, pages and text.
3. I run the checks and compare the page with the mock.
4. You try it on your computer.
5. After your yes, I commit it, and we go to the next part.

Migration numbers may shift if a part needs an extra one.
