# ImpactOS database plan

A new Supabase Postgres database, designed from [the approved mock](mockups/impactos-app-mock.html). Written on 18 December 2026 and updated on 20 December 2026. Files `0001` to `0007` are applied to the `impactos-dev` Supabase project, and all 98 checks pass there.

## 1. Why start again

I compared the fields in the mock with the nine old SQL files (80 tables). They were made for a different app.

| Area | Old SQL | The mock needs | Fits? |
|---|---|---|---|
| Beneficiary | One person. Female, male or other is required | Individual, school or village, with population and purpose of visit | No |
| Beneficiary file | Sections saved as loose JSON | 21 tabs with clear fields and lists | No |
| Services | Every service must belong to a program | Location, department, charges, cost, contribution, balance. No program needed | No |
| Service sessions | A group session with an attendance list | One beneficiary, start and end time, session type | No |
| Batches | Must belong to a program, with one facilitator | Up to three co-ordinators and no program | No |
| External program | A list of government schemes | An event the NGO held, with participants, cost and outcome | No, a different meaning |
| Assessments | Beneficiaries only, with scores | Also batches, volunteers, branches and providers | No |
| Programs | Donor names as text, no amounts | Funder, sanctioned amount, theme, manager, budget heads | Partly |
| Photos | Upload and consent | Also review, rating, trash, "Show on Home" | Partly |
| Branches | Good | Also "reports to" another branch | Nearly |
| Users and roles | Good | Also modules for each person, and departments | Nearly |
| Finance, Fundraising, HR, Governance | Nothing | Four full modules | Missing |

The main ideas in the old security code are sound, so they were written again in the new files. The old SQL files have been removed and stay in git history.

## 2. Rules for every table

1. **Every NGO's data is separate.** Each NGO table has an `organization_id`, and Postgres row-level security checks it on every read and write.
2. **Links can't cross NGOs.** Links between tables include the organisation, so one NGO's donation can't point to another NGO's donor.
3. **Modules are checked in the database,** not only in the menu. A person without Finance can't read Finance tables.
4. **Branches are checked too.** A person limited to Barhi sees only Barhi's records.
5. **Flexible, but still checked.** What the app must work with, such as name, branch and status, has its own column. Every other field is defined by the NGO's admin, and the database checks each saved value against that definition.
6. **Money is exact.** Amounts use `numeric(14,2)`, never rounded decimals.
7. **Types, lists, fields and statuses belong to the admin.** Where a status drives a rule, the admin names it freely and picks how it behaves, such as open or closed.
8. **Numbers come from the database,** such as file, receipt, voucher, claim and employee numbers. Two people saving at once can't get the same number.
9. **Nothing important disappears.** Records are closed, cancelled or moved to trash. Money and receipts are never deleted.
10. **Every important change is logged:** who, when, the old value and the new value.
11. **Private details are kept apart.** Bank, ID, medical and salary details have their own tables and permission. Account and ID numbers are encrypted.
12. **Standard columns:** `id`, `organization_id`, `created_at`, `created_by`, `updated_at`, `updated_by`.

## 3. What each NGO's admin can change

No code or SQL change is needed for any of this.

| The admin can | Example |
|---|---|
| Add, rename or hide types of beneficiary | Self-help group, Household, Orphanage, Cattle camp |
| Say what a type counts as in reports | Person, group, place or other |
| Add, rename, reorder or hide fields | "Number of Members", needed, at least 5 |
| Show a field or tab for some types only | Date of Birth only for Individual |
| Add tabs, filled in once or with many rows | A "Loans" tab for self-help groups |
| Mark a tab as private | Health details |
| Make their own dropdown lists | "Group Activity" |
| Add statuses with any name | "Moved away", which behaves as closed |
| Change how numbers look | `HO262700001` or `AVS/2627/500` |
| Use Hindi names | For types, lists, choices, tabs and fields |

**What stays fixed, to protect the data**
- Name, type, branch, status, registration date and file number are always there. All except the file number and type can be renamed on the form.
- A used type, choice or field is hidden, never deleted, so old records still make sense.
- The kind of a field, such as text or date, can't change after it is made. Hide it and add a new one.
- Security, money, receipt, approval and Tally rules are the same for every NGO.

Donors, employees, volunteers and programs will use the same set-up in their phases.

## 4. The tables

124 in total, made a few at a time. The first 35 are written.

### A. Foundation (phase 0, written)

| Table | What it holds |
|---|---|
| `organizations` | Name, short name, web address name, status |
| `organization_details` | Head, financial year, PAN, 80G, address, contact, mission |
| `profiles` | One row for each person who can sign in |
| `audit_log` | The history of changes. Nobody can edit it through the app |
| `sign_in_events` | Sign-ins and failed attempts |
| `modules` | Program, Finance, Marketing and the others |
| `organization_modules` | Modules switched on for this NGO |
| `permissions` | Fixed list of actions, such as "Register beneficiaries" |
| `roles` | Admin, Program Manager, Field Worker and your own roles |
| `role_permissions` | What each role may do |
| `organization_members` | A person's role, main branch, department, active or not |
| `member_modules` | Modules ticked for each person |
| `username_logins` | Usernames for staff who have no email |
| `branches` | Name, code, reports to, address, contact |
| `departments` | General, Finance, Water and Sanitation |
| `member_branches` | Branches each person may see |
| `invitations` | Staff invites, with the chosen role, modules and branches |
| `entities` | Kinds of record the app knows, such as beneficiary |
| `record_types` | The admin's types for each kind |
| `lookup_lists` | Dropdown lists |
| `lookup_values` | The choices in each list |
| `form_sections` | Parts and tabs of a form |
| `form_fields` | Fields, with type, rules and Hindi label |
| `form_section_types` | Which types a tab is for |
| `form_field_types` | Which types a field is for |
| `number_series` | How file, receipt and voucher numbers look |
| `setup_templates` | The starting set-up a new NGO gets |
| `files` | Every uploaded file: where it is in R2, size and status |
| `notifications` | Messages for one person |
| `import_jobs` | Excel imports and their errors |

### B. Flash updates (phase 2)

| Table | What it holds |
|---|---|
| `flash_updates` | Title, text, audience, branch, department, dates |
| `flash_update_reads` | Who has seen it |

### C. Finance (phase 3)

| Table | What it holds |
|---|---|
| `programs` | Name, theme, branch, manager, dates, sanctioned amount, target. Made here because Finance needs it |
| `finance_categories` | Label, income or expense, Tally ledger and group, travel or not |
| `payment_sources` | Bank, cash and staff advance, with Tally ledger |
| `finance_settings` | Claim supervisor, approval limits, bill limits, opening balance |
| `finance_entries` | Every income and expense, with bill, status and reviewer |
| `expense_claims` | Claim number, person, purpose, program, status |
| `expense_claim_bills` | Up to 15 bills in each claim, with travel details and payment |
| `expense_claim_steps` | Who approved, sent back or paid, and their note |
| `program_budget_heads` | Budget for each category in a program |
| `tally_exports` | Each export, its dates, totals, files and unlock history |

**How money connects:** each entry records where it came from: typed in, a donation, a claim bill, a payroll or a membership fee. The database allows only one entry for each of these. Entries exported to Tally are locked.

### D. Program (phase 4)

| Table | What it holds |
|---|---|
| `places` | State, district, block, panchayat and village |
| `beneficiaries` | File number, type, name, branch, status, phone, and the admin's own fields (written) |
| `beneficiary_entries` | Every tab of the file: demographics, education, family, needs, documents and any tab the admin adds (written) |
| `beneficiary_consents` | Consent to keep details and to use photos, and when it was withdrawn (written) |
| `beneficiary_bank` | Bank details (private, encrypted) (written) |
| `beneficiary_branch_changes` | "Change Location" history (written) |
| `beneficiary_programs` | Which programs a beneficiary is in |
| `batches` | Name, formation date, open or closed |
| `batch_coordinators` | Up to three co-ordinators |
| `batch_members` | Beneficiaries in the batch |
| `services` | Services master: code, type, department, charges, cost |
| `service_providers` | Staff, agency, contractor or volunteer, and days available |
| `service_schedules` | Planned services |
| `service_deliveries` | Availed services, with contribution, balance and outcome |
| `service_sessions` | Date, start and end time, type, provider, status |
| `assessment_templates` | Name, version, who it is for |
| `assessment_questions` | Any number of questions |
| `assessments` | One completed assessment |
| `assessment_answers` | One answer for each question |
| `camps` | Camp details |
| `camp_members` | Beneficiaries who came |
| `external_programs` | Events held, participants, cost, outcome, follow-up |
| `goal_sheets` | Name, beneficiary, dates, owner, status |
| `goals` | Goals with baseline, target and achieved |
| `recruiters` | Companies and contacts |
| `job_opportunities` | Job, positions, dates, eligibility |
| `job_opportunity_skills` | Skills needed |
| `placements` | Placement history |

**One set of service tables:** schedules, deliveries and sessions can be for a beneficiary or for a batch, so batch services don't need copies of the same tables.

### E. Fundraising (phase 5)

| Table | What it holds |
|---|---|
| `donors` | File number, type, category, contact, tax status, source |
| `donor_private` | PAN and one other ID (encrypted), with a keyed hash to find the same PAN again |
| `donor_entries` | Tabs of the donor file: addresses, documents, occasions and the admin's own |
| `donations` | Amount, currency, rate, rupee value, method, plan, purpose, status |
| `donation_receipts` | Number, series (Indian, FCRA, goods), a copy of the facts, sent on, cancelled. The PDF is made from the copy |
| `in_kind_donations` | Items, quantity, units, value |
| `donor_beneficiaries` | Donor to Beneficiary links |
| `donor_engagements` | Calls, letters, proposals |

**Receipts:** a cancelled receipt keeps its number and is marked cancelled. The number is never used again.

### F. Marketing (phase 6)

| Table | What it holds |
|---|---|
| `field_reports` | Program, place, activity, date, what happened, result |
| `field_report_themes` | Problem themes |
| `photos` | File, consent, children, rating, review status, trash date, "Show on Home" |
| `photo_people` | Beneficiaries who can be recognised in a photo |
| `storage_settings` | Storage limit, warning level and days in the trash |
| `special_days` | Days worth planning posts around |
| `content_posts` | Calendar posts, platform, format, stage, caption |
| `content_post_photos` | Photos used in a post |
| `stories` | Impact stories, case studies and campaigns |
| `story_themes` | Themes of a story |
| `story_photos` | Photos used in a story |

**Safety rule in the database:** a photo can be used in a post, story or on Home only if it is approved, has consent and shows no children.

### G. Human Resources (phase 7)

| Table | What it holds |
|---|---|
| `employees` | Code, name, designation, department, branch, dates, type, status, app login |
| `employee_private` | IDs, bank, family and emergency contact (private, encrypted) |
| `employee_pay` | Salary with a start date, so old payslips stay correct |
| `employee_entries` | Tabs of the staff file: education, past work, papers and the admin's own |
| `inductions` | The 9 steps, saved until finished |
| `holidays` | Name, date, type, branch |
| `leave_types` | Days each year, paid or unpaid |
| `leave_requests` | Dates, reason, approval |
| `attendance` | One mark for each person each day |
| `hr_settings` | Weekly days off, half days, Finance category for salaries |
| `payroll_rates` | PF and ESI rates with a start month |
| `payroll_runs` | One for each month: draft, approved, paid |
| `payroll_lines` | Each person's pay and deductions for that month |
| `volunteers` | Details, type, status |
| `volunteer_activities` | Activity, dates, place, contact person |
| `volunteer_activity_skills` | Skills needed |
| `volunteer_assignments` | Volunteers in each activity |

### H. Governance (phase 8)

| Table | What it holds |
|---|---|
| `governance_settings` | People a meeting needs, income category of fees |
| `board_members` | Role, term, signatory |
| `board_member_ids` | PAN (encrypted) and the last 4 digits of Aadhaar, kept apart |
| `association_members` | Number, type, yearly fee |
| `membership_payments` | Fee paid for each year |
| `meetings` | Type, date, venue, agenda, minutes, signed on |
| `meeting_attendees` | Who was present |
| `resolutions` | Text, proposer, seconder, votes, follow-up |
| `policies` | Title, category, version, review date |
| `policy_acceptances` | Who accepted which version |
| `registrations` | 12A, 80G, CSR-1, FCRA and others, with dates |
| `compliance_filings` | Filing, period, due date, filed on |
| `compliance_reminders` | Which reminder was sent, so nobody gets it twice |
| `readiness_items` | The NGO readiness list with its answers; an NGO can add its own |

**Signed minutes are locked** by the database, not only by the page.

### I. Your super dashboard (phase 11)

| Table | What it holds |
|---|---|
| `platform_staff` | You and your team |
| `plans` | Starter, Growth, Premium |
| `plan_modules` | Modules in each plan |
| `plan_limits` | Users and storage in each plan |
| `subscriptions` | Each client's plan and dates |
| `client_invoices` | Bills to clients |
| `client_payments` | Payments from clients |
| `support_tickets` | Client requests |
| `support_access` | Time-limited permission from a client to look at its data |
| `platform_audit_log` | Everything your team does |

## 5. Where I changed the mock's fields

The screens stay almost the same. These changes make the data safer or more useful.

| In the mock | In the database | Why |
|---|---|---|
| Full Aadhaar number for beneficiaries and donors | Last 4 digits only | Storing full numbers carries legal and security risk |
| Password typed in the user form | Supabase sign-in, by invite or a temporary password | Passwords are never stored in our tables |
| Exactly 2 goals and 4 questions | As many as needed | No limits built into the tables |
| Age | Worked out from the date of birth | It would become wrong every year |
| Leave balance, storage used, budget used | Worked out from the records | Saved totals can become wrong |
| Photos have no separate consent history | Beneficiary consent history added | Needed if a person withdraws consent |
| State, Region, Area, Block and Cluster access | Branch access only | Simpler for small NGOs. The other levels can be added later |
| IMEI number | Left out | Not useful for a web app |

## 6. SQL files, in order

Files are written phase by phase, not all at once. Each has its own security test.

| Phase | Files |
|---|---|
| 0 | `0001_helpers`, `0002_organizations_people`, `0003_access`, `0004_branches_departments`, `0005_flexible_setup`, `0006_files_messages`, `0007_beneficiaries` (written early, as the first flexible record) |
| 1 | `0008_staff_access` |
| 2 | `0009_admin_pages` |
| 3 | `0010_programs`, `0011_finance_setup`, `0012_finance_entries`, `0013_expense_claims`, `0014_budgets`, `0015_finance_reports`, `0016_tally_export` |
| 4 | `0017_places`, `0018_beneficiary_programs`, `0019_batches`, `0020_services`, `0021_assessments`, `0022_camps_external`, `0023_goals`, `0024_placement`, `0025_program_reports` |
| 5 | `0026_donors`, `0027_donations`, `0028_receipts`, `0029_donor_links` |
| 6 | `0030_photos`, `0031_media_storage`, `0032_content_posts`, `0033_stories` |
| 7 | `0034_employees`, `0035_inductions`, `0036_leave`, `0037_attendance`, `0038_payroll`, `0039_volunteers`, `0040_hr_people` |
| 8 | `0041_board_members`, `0042_meetings`, `0043_policies`, `0044_compliance`, `0045_readiness`, `0046_policy_text` |
| 9 | `0047_home_dashboard` |
| 11 | `0048_platform` |

Some links are added when the second table arrives. For example, a program's funder is linked to a donor in `0026_donors`.

## 7. What happens to the old code

- **Old SQL files and their tests:** removed on 20 December 2026. They stay in git history under "Version 1".
- **Screens and parts:** kept where useful, such as buttons, tables, forms, sign-in pages, file upload, PDF and Excel.
- **Old pages:** about 115 code files read or write the old tables. The Program, Media, Admin and super dashboard pages are hidden until their phase, then connected to the new tables or rebuilt.
- **This makes phases 1, 2, 4 and 6 bigger** than I first said, because those pages can't be used as they are.

## 8. How each SQL file is checked

1. Run it on the empty development database.
2. Test with two NGOs: one can't read, change or link to the other's records.
3. Test a person without the module, and a person from another branch.
4. Test the rules, such as locked entries, signed minutes and unique numbers.
5. Create the TypeScript types from the database, so the code and tables always match.
