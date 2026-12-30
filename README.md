# New Jersey Business Directory

A directory of New Jersey businesses that administrators fill in by hand. Every business gets its own page, and owners can claim and manage it for free. Includes an outreach CRM and an optional AI services section for verified owners.

Built with Next.js and Postgres.

## Put it online

The site needs a server and a database, so GitHub Pages cannot run it. These steps use Vercel and Neon.

1. Sign in at [vercel.com](https://vercel.com) with GitHub, choose **Add New > Project** and import this repository.
2. Under **Environment Variables**, add `SETUP_KEY` with any long secret phrase, then deploy.
3. Open the project's **Storage** tab, create a **Neon** Postgres database and connect it to the project. This adds `DATABASE_URL` for you.
4. Redeploy from the **Deployments** tab. The tables, categories, counties and towns are created on the first visit.
5. Open `/setup` on your site, enter your setup key and create the administrator account. The page turns itself off afterwards.
6. Add your domain under **Settings > Domains**, set `SITE_URL` to it (for example `https://www.example.com`) and redeploy.

Set `SITE_URL` before you send any claim links, because the links use that address.

Vercel's free Hobby plan is for non-commercial use. A site that promotes paid services needs the Pro plan.

## Settings

| Name | Needed | What it does |
| --- | --- | --- |
| `DATABASE_URL` | Yes | Postgres connection string |
| `SETUP_KEY` | Yes | Unlocks `/setup` once |
| `SITE_URL` | Recommended | Public address used in links and search engine tags |
| `SITE_NAME` | No | Name in the header, titles and emails |
| `RESEND_API_KEY`, `EMAIL_FROM` | No | Turns on email through [Resend](https://resend.com) |
| `ADMIN_NOTIFY_EMAIL` | No | Where new messages and claims are emailed |
| `MAILING_ADDRESS` | No | Printed at the foot of invitation emails |

Never put these values in a file in this repository. It is public.

## Daily use

1. **Add a business:** Admin > Businesses > Add new business. Name, town and one category are enough to publish.
2. **Invite the owner:** open the business, then Outreach and claiming. Copy the text message, or send the email.
3. **Verify the claim:** the owner opens the link, creates an account and verifies in one of three ways:
   - a code emailed to the address on the listing (needs email turned on)
   - a code you read out when you call the number on the listing (shown in Admin > Claims)
   - your manual review
4. **Follow up:** set an outreach status and a date. Admin > Outreach > Follow-ups due lists who to call.

Codes only go to contact details already on the listing, never to ones the claimant types in.

**Contact details confirmed** means you checked the details with the business. **Owner verified** means the owner passed verification. They show as separate labels.

## Run it on your computer

Needs Node.js 20 or newer. A local database is created in `.data/`, so nothing else is required.

```
npm install
SETUP_KEY=anything npm run dev
```

Open http://localhost:3000/setup.

## Where things are

- `app/` pages; `app/admin` and `app/dashboard` are the private areas
- `lib/actions/` everything that changes data, with its permission checks
- `lib/db.ts` database tables
- `lib/seed-data.ts` starting categories, counties and towns
- `app/globals.css` colors and layout
- `app/privacy`, `app/terms` starter text; have it reviewed before launch
