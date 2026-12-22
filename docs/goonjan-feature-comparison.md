# Goonjan features compared with ImpactOS

Seen on 17 December 2026 through Ambedkar Foundation's own login, by reading screens only. Nothing was saved, exported or changed, and no beneficiary or donor details are recorded here.

The ImpactOS column comes from the code and database migrations. "Have" means the feature exists in code, not that it has been tested with real data.

## Summary

| Goonjan module | ImpactOS | What is missing |
|---|---|---|
| Dashboard | Partly | Period filter, charts and trends |
| Beneficiary | Have | Goal sheets, family members, document store, Excel/PDF report set |
| Services | Have | Beneficiary contribution amount, scholarship report |
| Batch | Have | Batch report set |
| Assessment | Have | Assessments for branches and providers |
| Camp, External Program | Mostly (Activities) | Contribution in cash and kind, trainer, follow-up plan |
| **Donor** | **Missing** | Whole module |
| **Volunteer** | **Missing** | Whole module |
| **Placement** | **Mostly missing** | Recruiters and job openings; only a placement section on the person's file exists |
| Flash updates | Partly | Notices written by the NGO; today only the platform team can post announcements |
| Admin | Have | SMS setup, password policy screen |

## What each Goonjan module does

### Dashboard
- Period: today, week, month, quarter, year or custom dates.
- Count cards: beneficiaries, scheduled services, availed services, assessments, goal sheets, camps, external programs, donors, volunteers, projects, batches.
- Beneficiary counts by age, gender and disability, filtered by branch and registration date.
- Month-by-month registrations and purpose of visit for three financial years.
- Services given by age, gender and department.

### Beneficiary
- List: name, file number, date of birth, registration date, phone, city. Search, advanced search, "my beneficiaries", Excel export.
- Actions: edit, file, print card, view, schedule service, avail service, change location, profile, add assessment.
- Registration: identity and ID numbers, guardian, type, status, address, four phone numbers, population, purpose of visit, relationship manager, linked donor, photo by upload or camera.
- Goal sheets: name, dates and status for each person.
- Reports: registration, contact, profile, education, bank, services, needs, social benefits, assessment, documents, family, baseline goals, summary.

### Services
- Scheduled, availed, cancelled, sessions and providers. Availed services record a contribution.
- Sessions: provider, session type, start and end time, status, and bulk status change.
- Reports: scheduled, availed, department by year, scholarship, beneficiary count, location.

### Batch
- Up to three coordinators, formation date, and members picked from a beneficiary search.
- Batch services, sessions, assessments, closed batches.
- Reports: by branch, provider and batch; attendance; assessment.

### Donor
- Donor record: type, category, age group, source, referral, PAN, Aadhaar, employee ID, tax status, preferred engagement, addresses and contacts.
- Money donations: currency, amount, instrument or reference number, donation and instrument dates, status.
- Non-financial donations with a rupee value.
- Separate receipt number prefixes for normal and FCRA donations; tax deduction section.
- Links a donor to the beneficiaries they support.
- Engagements (contact history): type, date, subject, bulk entry, upcoming special occasions.
- Summaries by purpose, department, location, year and plan.
- Reports: donations over Rs 10,000, donor details, financial, non-financial, utilisation.

### Camp and External Program
- Camp: branch, provider, department, dates, place, donor, files, linked beneficiaries.
- External program: location, category, participant count, trainer, contribution in cash and in kind, outcome, follow-up plan.

### Volunteer
- Volunteer record: type, status, preferred location, work from home, company, designation, qualification.
- Activities: volunteers required and assigned, dates, contact person, stage, deliverables, skills with proficiency.

### Placement
- Recruiters: job sector, partnership stage, contacts.
- Opportunities: positions, location, valid until, interview place, pay, qualification, age, gender, disability, experience, skills with proficiency.

### Admin
- Organisation profile with 80G, 35AC and FC details; branches; departments; roles; permissions; users; user audit report; password policy; SMS setup.
- "Parameters" screens set drop-down values, mandatory fields, custom fields and duplicate checks for each module.
- Assessment builder: versions, up to 250 questions, data type, mandatory flag, answer mapping.
- Bulk upload for organisation, beneficiary, services, batch, assessment and donor data.

## Where ImpactOS already goes further
Consent records, Hindi and English, field photo uploads that wait for signal, government scheme tracking, indicators against targets, milestones, follow-up list, and full Aadhaar numbers never stored.

## Suggested order
1. **Donor module:** donors, donations, receipts, donor-to-beneficiary link, utilisation report. Largest gap. Receipt and FCRA rules need checking with your accountant.
2. **Dashboard:** period filter, trends and age, gender and disability charts.
3. **Goal sheets, family members and documents** on the beneficiary file.
4. **Volunteers**, then **placement**, if you use them.
5. **Report set** and NGO notices.

## Not checked
- Parameter screens for service providers, batches, branches, camps and volunteers.
- Batch scheduled and availed lists, and the batch and volunteer assessment searches.
- The inside of a beneficiary or donor file, and the donation form, because they open on a real person's record.
- The permission list for each role, and the contents of any report.
