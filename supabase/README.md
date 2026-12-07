# Supabase setup

1. Create a Supabase project.
2. Copy the Project URL and publishable (or legacy anon) key into a local `.env` using `.env.example` as the template.
3. Install the Supabase CLI and authenticate: `npx supabase login`.
4. Link the project: `npx supabase link --project-ref YOUR_PROJECT_REF`.
5. Apply the schema: `npx supabase db push`.
6. In Supabase Authentication settings, configure the sign-in methods and redirect URLs before enabling customer login.
7. Create the first administrator only through a trusted SQL editor/session; do not expose role editing to customers:

```sql
update public.profiles
set role = 'admin'
where id = 'AUTH_USER_UUID';
```

The migration creates the product catalog, size/color stock variants, customer profiles, COD orders, order items, row-level security policies, and the transactional `place_cod_order` RPC. The RPC calculates prices from the database and reserves stock in the same transaction. No KPay/WavePay or payment-proof workflow is included.

Never use a Supabase `service_role` key in the mobile app. The app must use only the publishable/anon key; admin access is enforced by database policies.
