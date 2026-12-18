# HisaabPro email and security setup

## Account emails (Supabase Auth)
Signup confirmation and password recovery are sent by Supabase Auth, not by the business-email function.

1. In Supabase Dashboard, open Authentication → URL Configuration.
2. Set the Site URL to the exact production HisaabPro origin.
3. Add only real production and development callback URLs to the redirect allow-list.
4. In Authentication → SMTP Settings, configure a verified transactional SMTP provider. Do not rely on a shared default provider for production.
5. Configure the sender domain and publish SPF and DKIM records. Add DMARC after validating the domain.
6. Customize and test confirmation and password-recovery templates.
7. Test signup confirmation, expired links, password reset, and redirect behavior.

Login/security alert emails are not yet implemented. Add them only through trusted server-side Auth hooks or a server-side event pipeline, never from a browser-reported event.

## Business emails (Resend Edge Function)
The send-business-email Supabase Edge Function supports invoice, payment-reminder, and statement templates. It requires a verified sender domain in Resend.

Set these Supabase Edge Function secrets:
- RESEND_API_KEY: Resend API key.
- MAIL_FROM: verified sender, such as HisaabPro <billing@your-verified-domain.example>.
- APP_ORIGIN: exact production origin, such as https://your-app.example.

SUPABASE_URL and SUPABASE_ANON_KEY are provided by the Supabase Edge Function runtime. Deploy with JWT verification enabled. Apply supabase/migrations/202612180001_business_email_quota.sql first. The function validates the Supabase access token and limits each account to 10 send attempts per hour.

The dashboard now supports saving a customer's email address and opening an Email Invoice action from a sale. It sends through the Edge Function after the user confirms the recipient. Set the correct sender business name under Settings → Business name before sending. The displayed business name is not a substitute for adding verified GSTIN, address, and statutory invoice fields. Payment-reminder and statement templates exist in the backend but do not yet have dashboard workflows. Delivery still requires configuration and end-to-end testing.

## Security notes
- Never expose RESEND_API_KEY, Supabase service-role keys, SMTP passwords, or other private credentials in VITE_* variables, browser code, screenshots, or Git.
- Use a verified sending domain and monitor bounces/complaints. Do not send unsolicited bulk email.
- Current business_data JSON and localStorage data are not end-to-end encrypted. Exported JSON backups are plaintext.
- Email content is processed by email providers and recipient mail systems; email is not end-to-end encrypted by this feature.
- A production security review still needs authorization tests, abuse/rate-limit tests, dependency scanning, backup/restore tests, and independent penetration testing.
