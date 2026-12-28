# Receipt Split • shared edition

A static GitHub Pages app with a two-member Supabase workspace. The offline edition is independent. The unconfigured site contains no orders and shows a setup notice.

## Private setup

1. Use a dedicated Supabase project with email/password authentication. Provision two confirmed users in Authentication, disable public registration and record their user UUIDs privately. Each person uses a separate password. Do not use Walmart credentials.
2. Run setup.sql once in the Supabase SQL Editor. In Table Editor, insert one row in public.receipt_space with id 1. Set member_a and member_b to the two user UUIDs, first_name and second_name to the matching distinct first names used in your offline backups, and card_suffix to the four digits for the first member. Keep the default revision and receipts. Never commit the filled values. A different single card maps to the second person. Confirm the payer each time.
3. Put only the project URL (https://PROJECTREF.supabase.co without a trailing slash) and the sb_publishable_ key into config.js. Do not use a service role key, private key, account password or database password. Keep the project's Data API enabled for public.receipt_space. Row-level security restricts data to the two UUIDs. Do not loosen its policies or grants.
4. Put the contents of this directory at the root of the GitHub Pages source branch. Enable Pages from that branch and root folder in Settings > Pages. Use HTTPS. Limit repository write access to trusted maintainers because they can change the sign-in code. Keep backups out of Git. Only the shell is public.
5. Verify that each member can sign in. Test a small order before importing history. A third account should have no access. If you use Open backup, the selected JSON replaces every shared order after confirmation. Save a backup first. Migrate only orders both members may see.

## Everyday use

Check the delivery address on Walmart yourself, expand each delivery and paste one whole order. Review the extracted rows before confirming the split. The app syncs imported data and edits before final review. Raw clipboard text is not a saved field. Everyone in this workspace can change and delete all its orders.

Updates save after a short delay and other active tabs poll every five seconds. Finish typing and click outside text fields for updates. Wait for the saved message before closing. Sign-in is kept in memory for this tab. Download a private backup regularly. No automatic version archive is included.

Independent assignments to different products can merge. If two people change the same product differently or make incompatible edits, sync pauses. Download the local draft, reload the latest version and reapply the edits. Restoring a draft as a full backup would overwrite the other person's changes.

The bundled browser client is @supabase/supabase-js 2.121.0 (see SUPABASE-LICENSE.txt). No build step is needed.

## Invoice import

Upload one or several text-based itemized Walmart invoice PDFs in step 2. The browser uses the bundled Mozilla PDF.js 5.4.624 modules under the Apache 2.0 license (see PDFJS-LICENSE.txt). It reads text and column positions on the device. Original documents are never uploaded to the workspace. Scans, summary-only PDFs, and layouts that cannot be reconciled need manual review. Use one order per file.

You can also add a prepared receipt-batch-v1 JSON file with this control. It only adds new drafts. Open backup is a separate operation that replaces the workspace. Review duplicate checks based on order date and final four order digits. Confirm the delivery address, missing payers, returned items and savings before sharing. With a fully refunded line plus all its tax, the importer removes that line and the refunded tax and keeps a note. Any other refund pattern needs manual review.
