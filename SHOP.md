# Products and sales

Open /admin/products with an approved admin account. Add a photo, title and description. Leave Available to buyers unchecked to save a draft. Save, View and Copy link to share /buy/{id} in Instagram messages. Editing keeps the same URL. Hide a listing to stop new checkouts. Existing payment sessions may still complete.

- Physical items sell one per checkout in INR. Include Indian shipping in the price. Check To ship, arrange dispatch yourself and mark the paid order shipped.
- Digital items use private PDF or ZIP uploads up to 10 MB. Each purchase references the original file version. Anyone holding the emailed link can access that purchase until fully refunded. Keep links private. Retry email is available for failed deliveries.
- Affiliate offers use the full HTTPS tracking URL from your partner. Check the destination and tracking tag before sharing. Clicks count outbound button presses including repeats. Use the retailer reports for conversions and commissions.
- Business Kit keeps its original URL, pricing settings, email code and downloads. Sales totals include it. Gross sales exclude fully refunded purchases and do not subtract partial refunds, gateway fees or shipping costs.

## Release checks

The existing Cloud Build migration step now includes 20261215000000_shop. For manual releases run Prisma migrate deploy with the intended database before serving the new build. Generate the client during build. Include the kit files and migrations, shared Cashfree helpers and shop routes together.

Use the kit payment and email settings described in BUSINESS-KIT.md, the existing Cloudinary configuration, and NEXTAUTH_URL set to the storefront origin. Keep the existing signed /api/kit?webhook=1 endpoint subscribed to payment success and refund updates for both order types. Keep KIT_SECRET stable for download links.

Test on an isolated development database with Cashfree sandbox and a test inbox. Check a mobile checkout, a closed checkout recovered by webhook, a refund, failed email retry, the shipping queue and a real affiliate redirect. Verify both old kit editions. Production intentionally disables sandbox checkout.
