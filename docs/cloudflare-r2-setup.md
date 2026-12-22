# Cloudflare R2: setting up file storage

ImpactOS keeps every uploaded file in Cloudflare R2: bills now, photos and documents later. This page says how to set up R2 in a new Cloudflare account, and how to move the files when you change accounts, for example from your own account to the organisation's account for production.

Checked on 22 December 2026 with the development bucket `impactos-dev`.

## 1. How ImpactOS uses R2

- **One private bucket for each environment.** Development uses `impactos-dev`. Use `impactos-staging` and `impactos-prod` later. No bucket is ever public.
- **The browser sends files straight to R2.** The app first gives it a signed address that works for 10 minutes. The file never passes through the app, so the bucket must allow uploads from the app's addresses (CORS, step 6).
- **Files are opened through the app.** **Open bill** goes to `/api/files/<id>`. The app checks the person may see the record, then sends them to a signed R2 address that works for 5 minutes.
- **Supabase holds only the details of each file**, including its name inside the bucket (`storage_key`). For example: `<organisation id>/bill/2026/12/<file id>/voucher.jpg`.
- **The app needs only four values**, kept in `.env` or the hosting settings: `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` and `R2_BUCKET`. With all four filled in, the app uses R2. Without them, a developer's computer keeps files in `.data/files`. A live server refuses to start without them.

## 2. Turn on R2 in the new account

1. Sign in to the Cloudflare dashboard with the new account. For production, use an account the organisation owns, with at least two people as administrators.
2. Open **R2 Object Storage** and turn it on.
   - Cloudflare asks for a payment card, even if you stay within the free amount.
   - Free each month: 10 GB stored, 1 million writes, 10 million reads, and downloads are free.
3. Copy the **Account ID** from the R2 overview page. It has 32 letters and digits. This is `R2_ACCOUNT_ID`.

## 3. Create the bucket

1. In **R2 Object Storage**, click **Create bucket**.
2. **Name:** `impactos-prod`, or `impactos-staging` for testing. Lower-case letters, digits and hyphens only. This is `R2_BUCKET`.
3. **Location:** **Automatic**. Optionally pick **Asia-Pacific** as the location hint, since most users are in India.
4. **Jurisdiction:** leave it at the default.
   - Don't choose **EU** or **FedRAMP**. Those buckets use a different address, which the app doesn't use.
5. **Storage class:** **Standard**.
6. After the bucket is made, open **Settings** and check:
   - **Public access, R2.dev subdomain:** **Disabled**. This is the default.
   - **Custom domains:** none. The app doesn't need one.

## 4. Create the access key (API token)

1. Go back to **R2 Object Storage** and open **Manage API tokens**. On some screens this is **API** → **Manage API tokens**.
2. Click **Create Account API token**.
   - An account token keeps working if the person who made it leaves.
   - A **User API token** stops when that user is removed from the account.
3. Fill it in:
   - **Token name:** `impactos-prod app`
   - **Permissions:** **Object Read & Write**. Not "Admin": the app only needs to handle files.
   - **Specify bucket(s):** **Apply to specific buckets only**, then choose `impactos-prod`.
   - **TTL:** **Forever**. Or set an end date and put a reminder in the calendar to replace the token before it.
   - **Client IP address filtering:** leave it empty. Hosting servers don't have fixed addresses.
4. Click **Create**. Cloudflare shows three values **only once**:

   | Cloudflare shows | Put it in | Length |
   |---|---|---|
   | Token value | Nowhere. The app doesn't use it | about 40 |
   | Access Key ID | `R2_ACCESS_KEY_ID` | 32 |
   | Secret Access Key | `R2_SECRET_ACCESS_KEY` | 64 |

   If the window closes before you copy them, delete the token and create a new one.

## 5. Put the four values where the app reads them

| Where | What to do |
|---|---|
| Your computer | Edit `.env` in the project folder. Git never stores this file. |
| Hosting (Vercel for now) | **Project** → **Settings** → **Environment Variables**. Add the four values for **Production** only, then redeploy. Staging gets its own bucket and token. |
| Cloudflare Workers (later) | Put them in the Worker's **Settings** → **Variables and Secrets**, as secrets. |

Never paste the keys in a chat, an email, a ticket or a file that goes into git.

## 6. CORS policy

Without this, a person's browser is refused when it sends a bill, and the upload fails with a "network" error.

1. Open the bucket, then **Settings** → **CORS policy** → **Add CORS policy** (or **Edit**).
2. Paste the list for the bucket, and save.

**Development bucket (`impactos-dev`), as it is now:**

```json
[
  {
    "AllowedOrigins": ["http://app.localhost:3000", "http://localhost:3000"],
    "AllowedMethods": ["PUT", "GET"],
    "AllowedHeaders": ["content-type"],
    "MaxAgeSeconds": 3600
  }
]
```

**Production bucket (`impactos-prod`):** list every address people use the app on. Use `https`, with no `/` at the end:

```json
[
  {
    "AllowedOrigins": [
      "https://theimpactos.in",
      "https://app.theimpactos.in",
      "https://ambedkarfoundation.theimpactos.in"
    ],
    "AllowedMethods": ["PUT", "GET"],
    "AllowedHeaders": ["content-type"],
    "MaxAgeSeconds": 3600
  }
]
```

- **NGO addresses:** each NGO opens the app on its own address, `ORGNAME.theimpactos.in`. Every such address must be on the list.
- **Wildcards are not confirmed:** whether R2 accepts `https://*.theimpactos.in` is not established. Community reports of wildcard rules on R2 are mixed. Test it with the check in step 7 before relying on it. If it fails, add each NGO's address when the NGO is created.
- **Keep the list exact:** never use `"*"` in production. It would let any website send files into the bucket with a signed address.
- **Methods:** `PUT` is the upload, and `GET` lets the browser read a bill to show it.
- **Headers:** `content-type` is the only header the app sends with an upload.
- **Remove development addresses:** don't put `localhost` addresses in the production bucket.

## 7. Check the set-up

Run the check script from the project folder. It prints no keys. It writes one small test file, reads and deletes it, then asks the bucket whether a browser on each address may upload:

```powershell
node scripts/check-r2.mjs --origin http://app.localhost:3000
```

For production, keep the production values in a file that git ignores, such as `.env.production.local`, and pass it with `--env`:

```powershell
node scripts/check-r2.mjs --env .env.production.local --origin https://app.theimpactos.in --origin https://ambedkarfoundation.theimpactos.in
```

Every line should say `ok`. Then try it for real:

1. Sign in and open **My expense claims** → **Claim an Expense**.
2. Add a bill with a photo, and send the claim.
3. On the claim, click **Open bill**. The photo should open.
4. In the bucket's **Objects** tab, the file should be under the NGO's ID, in the `bill` folder.

What the check says when something is wrong:

| The check says | Usually means |
|---|---|
| `AccessDenied` on every step | The token is for another bucket, is read-only, has an IP filter, or the account ID is from another account. |
| `SignatureDoesNotMatch` | The secret is wrong. Often the token value was pasted instead of the Secret Access Key. |
| `InvalidAccessKeyId` | The access key ID is wrong, or its token was deleted. |
| `NoSuchBucket` | `R2_BUCKET` doesn't match the bucket's name. |
| "may upload" fails | That address is missing from the CORS policy, or has a `/` at the end, or uses `http` instead of `https`. |

## 8. Moving to another Cloudflare account

The database stores each file's name in the bucket, not the account. So moving means copying every file under the **same names** into the new bucket, then switching the four values. Nothing in Supabase changes.

1. **Prepare the new account.** Do steps 2 to 6 there, and run the check from step 7 against the new values.
2. **Copy the files while the app keeps running.** Use either tool:
   - **Cloudflare's Data Migration (Super Slurper),** in the new account under **R2** → **Data Migration**. The source is the old bucket, with an Object Read token made in the old account. Keep the file names unchanged.
   - **rclone,** on your computer. Set up two remotes, `old` and `new`, of type S3 with provider Cloudflare, each with its own account ID and keys:

     ```powershell
     rclone copy old:impactos-prod new:impactos-prod --checksum --progress
     ```

3. **Pause uploads.** Pick a quiet time, tell users, and stop uploads for a few minutes.
4. **Copy again.** This picks up the files added since the first copy. Then compare the two buckets:

   ```powershell
   rclone check old:impactos-prod new:impactos-prod --one-way
   ```

5. **Switch.** Put the new account's four values in the hosting settings and redeploy. Run `scripts/check-r2.mjs` with the new values, and open a few old bills in the app.
6. **Keep the old bucket for 30 days,** in case something was missed. Then delete its files, its token and the bucket.

Moving from a developer's computer to R2 works the same way. The files are in `.data/files`, in the same folders as their names in the bucket. Copy them with:

```powershell
rclone copy ".data/files" new:impactos-dev
```

## 9. Regular care

- **Replace the access key once a year,** or when someone who had it leaves:
  1. Create a new token.
  2. Put its values in the hosting settings, redeploy and run the check.
  3. Delete the old token.
- **Grow the CORS list:** when a new NGO gets its own address, add it to the production CORS policy, unless a wildcard was tested and works.
- **Watch usage** under **R2** → **Metrics**. Above 10 GB, storage costs about $0.015 per GB a month.
- **Back up the files:** Supabase backups don't include files. The plan in [tech-stack.md](tech-stack.md) is a weekly copy of new files to a separate bucket. That isn't built yet.
- **Clear out unattached files:** these are files uploaded to a claim that was never sent. They stay in the bucket, because their clean-up job isn't built yet.
