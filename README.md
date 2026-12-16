# HisaabPro

A mobile-friendly business management starter for small businesses in India.

## Included in this first build
- Responsive dashboard with sales, purchases, expenses, estimated profit and stock value
- Add and view sales, purchase and expense entries
- Product catalogue and customer list
- Search transaction records
- Export transaction records to CSV
- Browser localStorage persistence for this demo

## Run locally
```bash
npm install
npm run dev
```

## Important limitations
This is an early demo, not production accounting software. Records are stored only in the current browser on this device; they do not sync across devices and there is no cloud backup or login yet. Stock quantities are not automatically reconciled from sales and purchases yet. Profit is an estimate based on the cost entered with each sale and recorded expenses. Tax/GST, invoices, payment reconciliation, multi-user access and secure backups still need implementation and testing.

Built with React and Vite.

## Version 3.0 — cloud accounts
- Supabase email/password sign-up and sign-in.
- Private per-user cloud data row protected by Row Level Security (RLS).
- Existing V2 browser data is copied to the signed-in account the first time it is loaded, when no cloud row exists.
- Dashboard changes are saved to the user's cloud row.

### One-time Supabase setup
1. Create a Supabase project at https://supabase.com/dashboard.
2. Open SQL Editor and run `supabase/schema.sql` from this repository.
3. In Vercel → Project → Settings → Environment Variables, add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` using the Project URL and anon/publishable key from Supabase Project Settings → API.
4. Redeploy the Vercel project after saving the variables.
5. Keep email confirmation enabled. New users should confirm their email before signing in.

Only the public anon/publishable key belongs in frontend environment variables. Never expose a Supabase service-role key.

Cloud sync currently stores each account's app data as one JSON document. This is a first cloud-sync foundation; concurrent editing from multiple devices, audit history, team roles, and a normalized accounting database are future upgrades. Keep regular exports until the cloud flow has been tested with real data.
