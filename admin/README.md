# H3 Trends Collection Admin

A separate, mobile-friendly admin web app for managing the H3 Trends Collection catalogue and COD orders.

## Run locally

1. Copy `.env.example` to `.env.local`.
2. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` using the project's Supabase URL and publishable key. Never use a service-role key in this app.
3. Run `npm install` and `npm run dev` from this directory.

## First admin setup

1. Create an account from the Admin app using an email and password.
2. In Supabase SQL Editor, verify the email exists in Authentication → Users, then promote only the trusted owner account:

```sql
update public.profiles
set role = 'admin'
where id = (
  select id from auth.users
  where email = 'YOUR_ADMIN_EMAIL'
);
```

3. Sign in again. The app checks `profiles.role = 'admin'` before showing any admin tools.

Do not promote customer accounts. Never expose the Supabase service-role key in the browser.

## Image storage

Apply migration `20261207000200_admin_storage.sql` before uploading product photos. The `product-images` bucket is public for storefront image display; only authenticated admins can upload, replace, or delete files.

## Deployment

Deploy this directory as its own Vercel project with Root Directory set to `admin`, Framework Preset `Vite`, and the two `VITE_*` environment variables configured for Production, Preview, and Development as appropriate.