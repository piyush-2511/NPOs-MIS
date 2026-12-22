# ImpactOS: the operating system for non-profits

Plan, 17 December 2026. References: Goonjan, Sevastack and your own earlier apps.

## 1. Goal

One app where an NPO runs programs, fundraising, finance, people, compliance, media and its gallery. Staff enter something once, and every other part of the app uses it.

**Example.** A donor gives ₹50,000 for a pond. The donation issues a receipt, posts to the accounts and increases the pond project's budget. Field staff then record the cleaning with photos. The donor gets an update, the CSR report fills itself in, and the photos are ready for the website.

**Who it is for:** mainly small NPOs that can't afford software or specialist staff. Medium and large NPOs use the same app with more areas switched on. Ambedkar Foundation is the first user and test case.

### What "small NPO first" means

Picture one or two people who do the field work, accounts, donor calls and filings themselves, mostly on a phone, with no accountant on staff.

| Their problem | What ImpactOS does |
|---|---|
| No money for software | A low-priced Starter plan with a free trial. No other paid service is needed for the basics |
| No technical person | Ready in one sitting: answer a few questions, and categories, roles and filing dates are filled in |
| No accountant | Plain words, such as "Money in" and "Money out". The app does the accounting entries and the CA gets a ready file |
| One person does everything | One simple menu instead of nine areas |
| Missed filings | A calendar built from the registrations they hold, with reminders |
| Weak reports lose grants | Reports, certificates and the readiness score come from daily records |
| Poor network, basic phones | Small pages, compressed photos, and uploads that continue after a dropped connection |
| Little English | Hindi and English from the start, with other languages possible |

### One app, three sizes

| | Small: **Starter** | Medium: **Growth** | Large: **Premium** |
|---|---|---|---|
| Team | 1 to 5 people | 6 to 30 | More than 30, several branches |
| Menu | Home, People we help, Money, Photos, Filings | All nine areas, switched on as needed | All nine, plus branches and custom roles |
| Approvals | One person can record; the second person reviews later | A second person approves above a limit | Several steps by amount and type |
| Accounting | Money in and out, receipts, CA file | Budgets, advances, claims, Tally export | Full books, purchases, assets, payroll |
| Set-up | Self-service | Self-service with import | Guided import |

An NPO grows by switching things on. Nothing is re-entered.

## 2. What the two references teach us

### What I could and couldn't see

- **Goonjan:** menus, lists, most forms and the 22-section beneficiary file. A few settings screens were not opened.
- **Sevastack:** every item in the main menu, about 30 forms, and most sub-tabs and settings. The account is on the free plan with almost no data. I could not see paid screens (tasks, website builder, bank matching) in use, and I only saw the top of payroll. Some settings pages, including modules, custom fields and accountant access, were read only from their descriptions.
- Nothing was saved, sent or changed in either system.

### Side by side

| Area | Goonjan | Sevastack | ImpactOS takes |
|---|---|---|---|
| Beneficiaries | Very deep: person, school or village; 22 sections | Short form for a person or an organisation, with optional sections | Sevastack's short form, with Goonjan's depth opened when needed |
| Services delivered | Strong: schedule, avail, sessions, batches, providers | Projects, roll call, events | Goonjan's service flow inside Sevastack-style projects |
| Assessments | Form builder, up to 250 questions | Before-and-after surveys | One form builder that does both |
| Placement | Recruiters and job opportunities | Not seen | Goonjan's, as an optional module |
| Donors and receipts | Detailed donor form, engagement log | Faster entry, receipt design, pledges, public donation page | Sevastack's speed and Goonjan's engagement log |
| Grants and CSR | Not seen | Grant stages, proposal builder, utilization certificates | Sevastack's |
| Accounting | Donation records only | Vouchers, statements, budgets, vendors, purchase orders, assets, TDS | Sevastack's scope, in stages |
| HR | Users and volunteers only | Attendance, leave, payroll, reimbursements | Sevastack's, payroll last |
| Governance and compliance | Organisation details only | Board, meetings, resolutions, policies, filing calendar, readiness score | Sevastack's |
| Marketing | Flash updates | Email, WhatsApp, announcements, social planner, ads, website | Sevastack's, tied to real field work |
| Gallery | File uploads only | Not found as a module | **Our own: the main gap in both** |

### Sevastack: what is good

1. **It says why.** Empty pages explain what to do first and offer templates.
2. **Forms start short.** Extra details stay folded until needed.
3. **Everyday actions are quick.** "Save and add another", preset amounts, slip upload.
4. **Two-person checks.** A second person approves payments, purchases and public notices.
5. **NGO readiness score.** It lists 51 items funders ask for and marks the must-haves.
6. **Outsiders need no account.** On-ground partners reply to a task from a link, with a note and photo.

### Sevastack: what we should do better

1. **Too much at once.** Its menu has about 50 destinations and 34 settings. We use 9 areas and show people only what their role needs.
2. **Upgrade messages interrupt work.** Offers, locked pages and low-credit notices appear on working screens. We keep plans out of daily work.
3. **Field delivery is thinner.** We found no equivalent of Goonjan's batches, service providers and scheduled-to-availed flow.
4. **The same idea appears in several places.** Programs, projects, events and volunteer activities overlap. We define each one once (section 4).
5. **No gallery module found.** Field photos are not collected in one searchable place with consent.

### Goonjan: what we should do better

1. **Forms are long.** Many fields appear before they matter, and date of birth is required even for a village.
2. **Little guidance** on what to do next.
3. **Records stop at the module.** We saw no link from a donation through to spending and results.
4. **Full Aadhaar field.** We store only the last four digits.

### What you have already built

I read the documentation and database structure of your earlier projects. I did not run them or check their code line by line.

| Your project | What it already does | Use in ImpactOS | Gap to close |
|---|---|---|---|
| **accounts-recorder-app** | Income and expenses with bills, review queue, staff claims, supervisor then admin approval, payment records, project budgets, utilisation report, payout statements, duplicate checks, **Tally export** | Finance: claims, approvals, budgets, Tally | Built for one organisation; its data has no organisation ID |
| **Storage-Manager** | Photo upload with field report, review, gallery, consent, storage limits, content calendar, stories and campaigns, AI drafts, Google Drive or R2 | Gallery and Media | Built for one organisation |
| **impactos-programs** | Many NGOs in one installation, roles, branches, beneficiaries, services, batches, assessments, indicators, consent, encrypted bank details, Hindi and English | The base, and Programs | Its screens and fields need the new design |
| **NGO Attendance Tracker** | Staff, attendance, leave, holidays | People | Older setup (Vite); reuse the rules, not the code |
| **impactos-start** | Organisation sign-up and an empty dashboard | Nothing further needed | |

**Recommendation: don't start from an empty folder.** Keep the base of impactos-programs: separate data for each NPO, permissions, encryption and activity log. Give it the new screens and fields, then bring in Finance and Gallery from the other two. You said you wanted a fresh app, and users would still see one. Underneath, we would avoid rebuilding the riskiest parts. This is decision 1 in section 13.

Ideas to keep from Accounts Recorder:
- **A claim is not an expense until it is paid.** This keeps the books clean.
- **One claim, many bills.** Up to 15, each checked separately.
- **Simple approval.** One supervisor up to a limit (₹5,000 by default), then the admin as well.
- **Payments happen outside the app** and are only recorded in it.
- **Exported entries are locked,** and voucher numbers have no gaps.
- **No bill reading by AI.** Staff type the details.

## 3. The nine areas

| Area | Contains |
|---|---|
| **1. Home** | To-dos, approvals, today's sessions, filings due, key numbers |
| **2. Programs** | Projects, beneficiaries, services, batches, events, surveys, impact, placement |
| **3. Fundraising** | Donors, donations, receipts, campaigns, pledges, grants, CSR proposals |
| **4. Finance** | Expenses, budgets, approvals, purchases, vendors, advances, accounts, statements, assets, stock |
| **5. People** | Staff, volunteers, members, field partners, attendance, leave, payroll |
| **6. Compliance** | Filing calendar, registrations, board, meetings, resolutions, policies, readiness |
| **7. Media** | Content calendar, website, announcements, email, WhatsApp, press mentions |
| **8. Gallery** | Photos, videos, albums, consent, stories |
| **9. Admin** | Organisation, branches, users, roles, modules, custom fields, imports, audit log |

Every area can be switched off. Small NPOs start with the five-item menu from section 1. **Reports** and **Documents** are tabs inside each area, not separate places to hunt through.

## 4. Words we use

| Word | Meaning | Example |
|---|---|---|
| Program | Long-running theme | Water and sanitation |
| Project | Work with a budget, dates and targets | Barhi ponds 2026 |
| Service | A type of help | Pond cleaning |
| Delivery | That service given to someone, on a date | Sonpura pond, 6 December |
| Batch | Beneficiaries served together | Barhi villages, phase 1 |
| Event | One-off gathering with attendance | Hygiene camp |
| Fund | Money with a rule on its use | Scholarship fund, foreign contribution |
| Party | Any person or organisation, stored once | A donor who also volunteers |

## 5. Modules and forms

`*` means required. Every list has search, filters, export and import. Every form can have custom fields.

### 5.1 Programs

| Form | Fields |
|---|---|
| **Project** | Name*, Program, Category, Branch*, Location, Start date*, End date or Ongoing, Manager*, Status*, Target amount, Budget lines, Funders, CSR Schedule VII activity, SDGs, Target beneficiaries, Public page on/off, Cover photo |
| **Beneficiary, quick** | Type* (Individual/School/Village), Name*, Branch*, Village and District*, Phone, Photo, Consent*. Individual adds Gender* and Date of birth or approximate age*. School or Village adds Population and Contact person |
| **Beneficiary, full file** | Goonjan's sections, grouped into 6 tabs: Profile, Family and needs, Education and work, Health and disability, Documents and bank, Services and results |
| **Schedule service** | Beneficiary or Batch*, Project*, Service*, Date*, Repeat, Provider, Charge, Cost, Remarks |
| **Record delivery** | Start* and End date*, Provider*, Quantity, Contribution, Outcome, Photos, Location, Beneficiary confirmation |
| **Batch** | Name*, Project*, Co-ordinator*, Formation date*, Beneficiaries* |
| **Event** | Name*, Type*, Project, Branch*, Dates*, Place*, Expected number, Attendance, Trainer, Cost, Outcome, Follow-up, Photos |
| **Survey or assessment** | Name*, Linked to*, Stage (Before/After/One time), Questions*, Languages |
| **Indicator** | Name*, Project*, Unit*, Baseline, Target*, Source (counted automatically or entered) |
| **Grievance** | Raised by, Subject*, Details*, Assigned to, Due date, Status, Resolution |
| **Job opportunity** (optional) | Recruiter*, Role*, Positions*, Location*, Skills, Minimum education, Valid until*, Status |

### 5.2 Fundraising

| Form | Fields |
|---|---|
| **Donor** | Type*, Name*, Phone or Email*, Indian or foreign*, PAN or other ID, Address, Receipt language, Source, Relationship owner, Tags, Permission to contact, Birthday |
| **Donation** | Donor*, Amount*, Date*, Method*, Reference number, Project or Fund*, Campaign, Purpose, 80G receipt wanted, Payment proof, Bank account* |
| **Donation in kind** | Donor*, Date*, Item*, Quantity*, Unit*, Estimated value, Adds to stock |
| **Pledge** | Donor*, Amount*, How often*, Start and End*, Project, Reminders |
| **Campaign** | Name*, Goal*, Dates*, Project, Story, Photos, Public page, Share link |
| **Engagement** | Donor*, Date*, Type*, Medium*, Subject*, Direction, Notes, Next step and date |
| **Grant** | Title*, Funder*, Type*, Stage*, Amount, Dates, Reference number, Project, Reporting cycle, Next report due, Conditions, Owner |
| **CSR proposal** | Company*, Contact, Project*, Title*, Summary, Schedule VII activity, SDGs, Budget lines*, Expected impact, Attachments, Valid until |
| **Utilization certificate** | Grant*, Period*, Amount received, Amount spent (from expenses), Balance, Signatory |

Grant stages: Identified, Applied, Concept note sent, Shortlisted, Due diligence, Approved, Active, Completed, Rejected.

### 5.3 Finance

| Form | Fields |
|---|---|
| **Expense** | Amount*, Category*, Date*, Project or General*, Fund*, Paid from, Vendor, Status (Paid/Not paid/Reimburse someone), Bill photo, Bill number, Split |
| **Budget** | Project or Whole organisation*, Year*, Category lines*, Warning level |
| **Purchase order** | Vendor*, Project, Items*, Quantity*, Rate*, GST, TDS section, Delivery date, Terms |
| **Vendor** | Name*, Type*, Contact, GSTIN, PAN, MSME status, Bank details, Documents, Approved |
| **Expense claim** | Purpose*, Project*, then for each bill: Category*, Amount*, Bill date*, Paid to*, Bill photo*; travel bills add From, To and How |
| **Staff advance** | Holder*, Purpose*, Amount*, Issued on*, Account by*, Project |
| **Bank account** | Name*, Bank*, Account number*, IFSC*, Opening balance and date*, Foreign contribution account |
| **Voucher** | Type*, Date*, Debit and credit lines*, Narration*, Attachment |
| **Asset** | Name*, Category*, Purchase date*, Amount*, Location, Holder, Bill, Depreciation |
| **Stock item** | Name*, Category*, Unit*, Low-stock level; movements in and out with project and recipient |
| **TDS entry** | Deductee*, PAN, Section*, Payment*, Rate*, Amount*, Challan number, Deposit date |

Statements: receipts and payments, income and expenditure, balance sheet, trial balance, cash flow, project and fund balances, and an export for Tally.

### 5.4 People

| Form | Fields |
|---|---|
| **Employee** | Name*, Phone*, Email, Designation*, Department*, Branch*, Joining date*, Type*, Manager, PAN, UAN, Bank details, Emergency contact, Documents |
| **Volunteer** | Name*, Phone*, Email, Skills, Availability, Preferred location, Company, Consent* |
| **Volunteer activity** | Title*, Project, Dates*, Place*, Number needed*, Skills, Contact person*, Public sign-up |
| **Association member** | Name*, Joining date*, Membership type*, Fee, Office held, Governing body |
| **Field partner** | Person or NGO*, Name*, Phone*, Area, Work, Agreement |
| **Attendance, leave, claim** | Person*, Date or dates*, Type*, Reason, Bill for claims |
| **Team meeting** | Title*, Date and time*, Repeat, People*, Place or link, Agenda |

Also: ID cards with QR check, volunteer hours, certificates.

### 5.5 Compliance

| Form | Fields |
|---|---|
| **Filing** | Type*, Period*, Due date*, Owner*, Status*, Acknowledgement number, File |
| **Registration** | Type* (12A, 80G, CSR-1, FCRA, Darpan and others), Number*, Valid from and to, Certificate*, Renewal reminder |
| **Board member** | Name*, Role*, Email, Phone, Term start and end, PAN |
| **Board meeting** | Type*, Date*, Place or link*, Chairperson, Secretary, Agenda*, Notice, Attendance, Minutes, Signatures |
| **Resolution** | Number, Text*, Proposed by*, Seconded by*, Votes*, Meeting, Follow-up owner |
| **Policy** | Title*, Version*, Approved on*, Review due*, File*, Who must sign |

The **readiness score** lists what CSR, government and foreign funders ask for. It ticks items off from records already in the app, and the result can be shared as a PDF.

### 5.6 Media

| Form | Fields |
|---|---|
| **Post** | Title*, Channels*, Text in Hindi and English, Gallery items, Project, Publish date*, Approver*, Link after posting, Reach |
| **Announcement** | Category*, Title*, Summary*, Hindi version, File, Goes live*, Comes down, Approver* |
| **Email or WhatsApp message** | Audience*, Template*, Content*, Send time; only to people who agreed |
| **Press mention** | Publication*, Date*, Headline*, Link or scan*, Project, Tone |
| **Website page** | Title*, Sections, Hindi and English, Published |

In the first version, staff plan and approve posts here but publish them on each social network themselves. Automatic posting needs approval from each platform, so it comes later.

### 5.7 Gallery

The gallery is the bridge between field work and media.

| Form | Fields |
|---|---|
| **Upload** | Files*, Project or Event*, Date taken, Place, Photographer, Caption, Tags |
| **Album** | Name*, Project, Cover, Public or Private* |
| **Consent** | People shown, Consent given by*, Where it may be used* (reports, website, social), Expiry, Proof |
| **Story** | Title*, Beneficiary (name can be changed), Before, What we did, After, Photos, Approver* |

Rules:
- Photos added to a delivery, event or expense are stored once. Delivery and event photos appear in the gallery; bills never do.
- A photo without consent can't be used on the website, in posts or in donor reports.
- Photos of children are private by default and need a guardian's consent.
- Location data is removed from every public copy.

## 6. How it connects

```mermaid
flowchart LR
  D[Donation or grant] --> F[Fund and project budget]
  D --> R[Receipt]
  D --> L[Accounts]
  F --> S[Service delivered]
  F --> E[Expense]
  E --> L
  S --> I[Impact numbers]
  S --> G[Gallery]
  I --> C[Funder report]
  E --> C
  G --> C
  G --> M[Website and social]
  C --> D
  L --> X[Compliance filings]
  D --> X
```

## 7. Who sees what

| Role | Main use | Can't do |
|---|---|---|
| Owner | Everything | |
| Program manager | Projects, beneficiaries, deliveries | See salaries or donor IDs |
| Field worker | Own beneficiaries, today's work, photos | Export lists |
| Fundraiser | Donors, grants, proposals | Edit accounts |
| Accountant | Finance, receipts, TDS | See health or disability details |
| HR | Staff, leave, payroll | See donor records |
| Media | Gallery, posts, website | See beneficiary files |
| Board or auditor | Read-only statements and registers | Change anything |

- Access is also limited by branch.
- The person who creates a payment, purchase or public post can't approve it. Where an NPO has only one active user, the entry is saved as "not yet reviewed" until a trustee or the CA checks it through a secure link.
- Bank, health and ID details are hidden unless a role needs them, and each viewing is logged.

Volunteers, donors and field partners use secure links first. Full portals come later.

## 8. Design rules

1. Daily forms show eight fields or fewer at first. The rest is under "More details".
2. Every page answers three questions: what is here, what needs attention, what to do next.
3. Designed for a phone first. Field forms keep working without signal and send when it returns.
4. Hindi and English throughout, with light and dark themes.
5. ImpactOS navy and green. Our own layouts, wording and code; nothing copied from either product.

## 9. Technology

| Need | Choice |
|---|---|
| App | Next.js, TypeScript |
| Database | Supabase Postgres, with row-level security on every table |
| Sign-in | Our own Google OAuth flow; the Google ID token is then passed to Supabase for the session |
| Files | Cloudflare R2, private by default, opened through short-lived links |
| Email | Resend |
| Online payments | Razorpay or UPI (to be decided) |
| PDFs and reminders | Background jobs |
| Tally | XML export, from Accounts Recorder |

**Keeping it affordable**
- All NPOs share one installation, so a small NPO adds little cost.
- Photos are compressed before upload, and each plan has a storage limit with early warnings.
- WhatsApp starts as a free "share" button. The paid WhatsApp service is optional.
- Donations start with the NPO's own UPI QR code, which needs no payment company. Someone confirms each payment by hand.
- AI is an optional extra. Nothing depends on it.
- Free hosting tiers suit testing only. Their limits, pausing and commercial-use terms don't suit a service that many NPOs rely on, so a small running cost must be covered by paid plans, a sponsor or a grant.

**Data rules**
- Every record carries its organisation, branch, creator and timestamps.
- A person or organisation is one Party with many roles, so nobody is entered twice.
- Money is stored exactly, never as rounded (floating-point) numbers.
- Posted accounts are never edited or deleted. A mistake is reversed with a new entry.
- Receipt numbers come from the database, one series per type and year, with no duplicates.
- Deleted records go to a recycle bin, and every change is in the audit log.

**Main tables:** organisations, branches, users, roles, parties, programs, projects, beneficiaries, services, deliveries, batches, events, forms, responses, indicators, donations, receipts, pledges, campaigns, grants, proposals, funds, accounts, vouchers, voucher lines, expenses, budgets, purchase orders, assets, stock movements, employees, leave, attendance, filings, registrations, meetings, resolutions, policies, media files, consents, albums, stories, posts, approvals, audit log.

## 10. Plans, staff access and clients

### The three plans

| | Starter | Growth | Premium |
|---|---|---|---|
| For | Small NPOs | NPOs with several funded projects | Large NPOs and networks |
| Programs | Projects, beneficiaries, deliveries, events | + batches, sessions, assessments, indicators | + placement, custom forms |
| Fundraising | Donors, donations, receipts | + pledges, campaigns, grants, CSR proposals | + utilization certificates across many funders |
| Finance | Money in and out, CA file | + claims, approvals, budgets, advances, Tally export | + full books, purchases, assets, TDS |
| People | Staff list, volunteers | + attendance, leave, certificates | + payroll |
| Compliance | Registrations, filing reminders | + policies, readiness score | + board meetings and resolutions |
| Media and Gallery | Photos, albums, consent | + stories, content calendar, email | + own website and web address |
| Admin | Staff with module access | + branches, custom fields, custom roles | + higher limits, priority support |

This split is a first proposal. You can move any module between plans from the super dashboard, without changing code.

**Never limited by plan:** data security, consent, activity log, exporting your own data, and correct receipts.

**When a client moves to a lower plan or stops paying:** nothing is deleted. Modules outside the plan become read-only, and the client can still export their data.

**Prices.** This project currently holds sample prices of ₹1,999, ₹5,999 and ₹15,000 a month. Sevastack showed ₹999 for Starter and ₹3,999 for Growth on 17 December 2026. ₹1,999 looks high for the small NPOs you want to reach, so test the Starter price with five of them before fixing it.

### How access is decided

A person can use a module only if all four are true:

1. The client's **plan** includes it.
2. The client's admin has **switched it on**.
3. The admin **gave that person** the module.
4. The record belongs to their **branch or project**.

The server and the database check this, not only the menu.

### Adding a staff member

1. **Who:** name, phone or email. A field worker without email gets a username.
2. **Job:** pick one, such as Field worker, Accountant or Fundraiser. This ticks the usual modules.
3. **Modules:** the admin changes the ticks. Each module has one level: No access, View, Add and edit, or Approve. Modules outside the plan are shown as not included.
4. **Where:** all branches and projects, or chosen ones.
5. **Review and invite.** On first sign-in, the person sees only their modules.

Salary, health, bank and ID details are separate ticks and are off by default, whatever the module.

### Client web addresses

| Address | Purpose |
|---|---|
| `theimpactos.in` | Your marketing site and prices |
| `orgname.theimpactos.in` | The client's sign-in and workspace |
| `orgname.theimpactos.in/donate` and other public pages | Their donors and visitors |
| `console.theimpactos.in` | Your super dashboard |

- One app serves every address. You don't install anything for a new client: the address works as soon as the organisation is created.
- The domain needs one wildcard setting (`*.theimpactos.in`), done once.
- Names are checked for duplicates and reserved words such as `admin` or `mail`. A changed name keeps forwarding from the old one.
- Google doesn't accept wildcard return addresses. Sign-in therefore goes through one fixed address and then returns the person to their own NPO's address with a one-time code.
- Each client's sign-in stays on its own address, and the server checks on every request that the person belongs to that organisation.

### Client journey

Lead or sign-up → you create the client and choose a plan → address created → owner invited → guided set-up → trial → first invoice → renewal.

### Super dashboard: what exists already

I found these in the code of impactos-programs. I have not run them.

| You want to | In the code now | Still needed |
|---|---|---|
| See and add clients | Client list, client page, create client, notes | New design |
| Control plans and prices | Edit prices, limits and modules; change a client's plan; extend a trial | Rename Enterprise to Premium, apply the split above |
| Control features for one client | Feature flags | Simple on/off list of modules for each client |
| See billing | Invoices, UPI or bank payments confirmed by reference number, credit notes | Online payment later |
| Solve problems | Support tickets with replies, announcements | Conversation with attachments, reply-time target |
| Look inside a client's account | Read-only, approved by the client, at most 7 days, every view logged; emergency access | Nothing: keep these limits |
| Suspend a client | Change status | Clear warning steps before suspension |
| Protect the console | Separate address, staff list, time-outs, activity log | |
| Give clients their own address | Name check; the address shows public pages and sends sign-in to `app.theimpactos.in` | Move the workspace to the client's address |
| Give staff modules | Roles, permissions, branch and project limits | The five-step screen above, with ticks per person |

You should not be able to open a client's records freely. Beneficiary and donor data belongs to the NPO, and limited, logged access is something you can show clients as a reason to trust you.

## 11. Build order

### The MVP

One working app for one organisation, Ambedkar Foundation, at one address. It must be good enough to use every day.

| In the MVP | What it includes |
|---|---|
| **1. Sign-in** | Google and email sign-in, password reset |
| **2. Organisation** | Guided set-up, logo, registrations, bank details |
| **3. Staff** | The five-step invite with modules |
| **4. Home** | Today's work, dues, key numbers |
| **5. Projects** | Create, budget, progress |
| **6. Beneficiaries** | Village, school or individual; quick form and full file |
| **7. Deliveries** | Schedule, record with photos, outcome |
| **8. Donors and donations** | Donor file, donation, numbered PDF receipt by email |
| **9. Money** | Money in and out with bills, project balance, CA file |
| **10. Photos** | Albums by project and place, consent |
| **11. Filings** | Registrations, due dates, reminders |
| **12. Reports** | Beneficiaries, deliveries, donations and expenses, as PDF and Excel |

**Not in the MVP:** the super dashboard, plans and billing, client addresses, claims and approvals, batches, assessments, grants, payroll, content calendar, WhatsApp service and Goonjan import.

**Three things go in from day one,** even though clients come later, because adding them afterwards would mean rewriting the app:
- every record carries its organisation;
- every screen and action belongs to a named module;
- access is always checked through plan, switch, person and branch. In the MVP, the plan simply allows everything.

### Stages

| Stage | Delivers | Done when |
|---|---|---|
| **0. Mock** | Clickable mock of the 12 MVP parts | You approve it |
| **1. MVP** | The table above | Ambedkar Foundation runs one full month on it without Excel |
| **2. Clients** | Super dashboard, three plans, client addresses, support, manual billing | You add a second NPO in one sitting, and tests prove neither sees the other's data |
| **3. Pilot** | Three to five small NPOs on Starter | They still use it every week after two months |
| **4. Growth: finance and media** | Claims, approvals, budgets and Tally export from Accounts Recorder; content calendar and stories from Storage-Manager | Ambedkar Foundation moves from both apps with matching records |
| **5. Growth: programs and grants** | Batches, assessments, indicators, grants, CSR proposals, readiness score, Goonjan import | Daily Goonjan work can stop |
| **6. Growth: people** | Attendance, leave, certificates | Leave is no longer on paper |
| **7. Premium** | Full books, purchases, assets, TDS, payroll, board, website, placement | A CA accepts the statements |

Keep Tally or the current system as the official books until a CA accepts the app's figures.

## 12. Risks

| Risk | What we do |
|---|---|
| The scope is very large | Small release first, reuse what exists, switch off unused modules |
| Small NPOs can't pay enough to cover costs | Keep running costs low; test paid plans, sponsorship or grants early |
| Single-organisation code mixes NPO data | Add an organisation ID and tests to every table before moving any feature across |
| One mistake exposes every client, because they share one installation | Automatic tests that try to read another client's data, on every change |
| Users need help and there is no support team | Guided set-up, short Hindi videos, sample data, local partner NPOs |
| Tax rules are changing | Keep form names, sections and rates in settings with start dates. Sevastack shows new Income-tax Act 2025 form numbers (for example, Form 10BD becoming 113). **Your CA must confirm these before we use them** |
| Foreign contributions mix with local money | Separate bank account, fund, receipt series and reports, with mixing blocked |
| Personal data leaks | Minimum data, consent, hidden fields, access log. Get legal advice on DPDP Act duties |
| Wrong accounts | CA reviews the chart of accounts and statements before use |
| Staff stay on Excel | Short forms, Hindi, import tools and one trained person per branch |

## 13. Decisions

**Decided**
- ImpactOS is mainly for small NPOs, and also serves medium and large ones.
- Three plans by price: Starter, Growth and Premium.
- The client's admin chooses each staff member's modules while adding them.
- The MVP comes first, then the super dashboard and client addresses.
- Each client gets `orgname.theimpactos.in`.

**Needed before the MVP**
1. **Starting point:** build on the base of impactos-programs with new screens (recommended), or write everything again?
2. **MVP list:** is anything missing from the 12 parts, or not needed?

**Can wait**
3. Plan prices and the final module split (before stage 2).
4. Replace Tally later, or only export to it (before stage 4).
5. Foreign contribution (FCRA) features: needed, and when?
6. What to move from Goonjan and Accounts Recorder, and from which year?
