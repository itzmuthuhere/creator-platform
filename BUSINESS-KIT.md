# TechPulzo Business Kit launch

The landing page is at /business-kit. Checkout stays unavailable until the provider settings and database are ready. Deploy to staging first.

## Prepare the service

1. Use the project's Node 22 runtime. Run `npx prisma generate` at build time. Review pending migrations with `npx prisma migrate status` against the intended PostgreSQL database. Apply the reviewed migrations with `npx prisma migrate deploy`. The kit migration creates KitOrder and KitCode.
2. Deliver English.zip, Tamil.zip and Tamil-Mix.zip privately under data/business-kit in the server working directory. This repository is public. Git and Docker exclude the paid files. Mount a private read-only Cloud Storage volume containing the three ZIPs at /app/data/business-kit on the Cloud Run web service. Never put paid ZIPs in public. Only the three sample images and the free PDF belong in public/business-kit.
3. Set runtime secrets through your host's secrets manager. Use separate values in test and production. Do not put secrets in NEXT_PUBLIC variables or chat.

| Setting | Value |
| --- | --- |
| DATABASE_URL | Existing PostgreSQL connection |
| RESEND_API_KEY and EMAIL_FROM | Resend credentials and verified sender |
| KIT_SECRET | A new random secret of at least 32 characters, shared across service instances |
| CASHFREE_APP_ID and CASHFREE_SECRET_KEY | Matching Cashfree test or live pair |
| CASHFREE_MODE | sandbox for local development with an isolated database, production for live credentials only |
| KIT_PRICE | Default whole rupees, 199 if omitted |

4. Get the website approved in the Cashfree dashboard. Register the HTTPS webhook at https://techpulzo.in/api/kit?webhook=1 for payment success and refund status updates. Use a separate HTTPS test URL and isolated database for sandbox mode. The production build blocks sandbox checkout. A captured payment grants access. A full refund removes future access. Files already downloaded remain on the customer's device.
5. Test a payment using Cashfree sandbox locally. Verify receipt of a real email, OTP entry, all downloads and Already purchased from a second browser. Close checkout after payment and check webhook delivery. Test a refund. Switch to live credentials and the live webhook only after these checks pass. Smoke-test before sharing links.

## Campaign links

| Channel | URL | Optional price override |
| --- | --- | --- |
| Reel DM | https://techpulzo.in/business-kit?src=reel | KIT_PRICE_REEL |
| Instagram bio | https://techpulzo.in/business-kit?src=bio | KIT_PRICE_BIO |
| Group chat | https://techpulzo.in/business-kit?src=group | KIT_PRICE_GROUP |
| Facebook | https://techpulzo.in/business-kit?src=fb | KIT_PRICE_FB |
| WhatsApp | https://techpulzo.in/business-kit?src=whatsapp | KIT_PRICE_WHATSAPP |

All links are public and shareable. Source tags identify a campaign and do not prove subscription status. This code does not send Instagram DMs or verify subscription entitlement.

## Reviews and support

Buyers can submit a rating and review from the download window. Use Prisma Studio on the intended database to inspect KitOrder rows with a review. Check for private information before setting approved to true. Only approved reviews from paid, unrefunded orders are displayed. An edit requires approval again. No buyer name or email is displayed.

Access sessions last 24 hours. Buyers can return to Already purchased with the same email. Codes expire after five minutes, allow five attempts and have a 60-second resend interval. If someone paid with a mistyped email, verify the order in Cashfree through support before correcting it.

## Provider references
[Cashfree Web Checkout](https://www.cashfree.com/docs/payments/online/web/redirect)