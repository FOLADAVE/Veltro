# Veltro

**Stop managing your business in WhatsApp.**

Veltro is a business management dashboard built specifically for Nigerian freelancers and creative agencies. One clean platform to manage clients, track projects, send invoices and monitor revenue.

![Veltro Dashboard](public/veltro.png)

## 🚀 Live Demo

[https://www.getveltro.com.ng](https://www.getveltro.com.ng)

## 🎯 Who is it for?

- **Frontend Developers** — track client projects, manage retainers and know your monthly revenue
- **Designers** — manage design briefs, client feedback rounds and send professional invoices
- **Copywriters & Marketers** — track content projects, client deliverables and chase payments professionally

## ✨ Features

- **Client Management** — add, edit, delete and search all your clients
- **Project Tracking** — track projects linked to clients with status, budget and deadlines
- **Invoice Management** — create invoices with line items and record full or part payments (50%, 60%, instalments) with date, method, note and payment history
- **Pro PDF Invoices** — downloadable PDF with your logo, bank details and embedded ₦ support
- **CSV Exports (Pro)** — export invoices and payments (with invoice numbers) for reconciliation
- **Free / Pro Plans** — Free includes up to 5 active clients, 5 projects and 25 invoices (enforced in the database); Pro unlocks unlimited records, PDF invoices and CSV exports
- **Revenue Dashboard** — real stats pulled from your data — monthly revenue, active clients, projects in progress, pending invoices
- **Live Revenue Chart** — area chart showing revenue by the date each payment was received
- **Paystack Billing** — ₦1,500/month Pro plan with a 30-day expiry, verified on checkout return and by webhook
- **Secure Authentication** — signup, login, logout with Supabase auth and protected routes
- **Row Level Security** — every user sees only their own data
- **Fully Responsive** — mobile-friendly with hamburger navigation
- **Settings** — update profile, business name and password, reset a forgotten password, and delete your account

## 🛠 Tech Stack

| Technology | Purpose |
|------------|---------|
| [Next.js 16](https://nextjs.org) | React framework with App Router |
| [TypeScript](https://www.typescriptlang.org) | Type safety |
| [Tailwind CSS](https://tailwindcss.com) | Utility-first styling |
| [Supabase](https://supabase.com) | Authentication, database & Row Level Security |
| [Paystack](https://paystack.com) | Payment processing for Nigerian cards and transfers |
| [Recharts](https://recharts.org) | Real-time data visualization |
| [Lucide React](https://lucide.dev) | Icon library |
| [Vercel](https://vercel.com) | Deployment & hosting |

## 📁 Project Structure

veltro/
├── src/
│ ├── app/
│ │ ├── (auth)/
│ │ │ ├── forgot-password/
│ │ │ ├── login/
│ │ │ ├── reset-password/
│ │ │ └── signup/
│ │ ├── api/
│ │ │ ├── account/
│ │ │ │ └── delete/
│ │ │ └── paystack/
│ │ │ ├── checkout/
│ │ │ ├── verify/
│ │ │ └── webhook/
│ │ ├── auth/
│ │ │ ├── callback/
│ │ │ └── recovery/
│ │ ├── dashboard/
│ │ │ ├── billing/
│ │ │ ├── clients/
│ │ │ ├── invoices/
│ │ │ ├── projects/
│ │ │ ├── settings/
│ │ │ ├── layout.tsx
│ │ │ └── page.tsx
│ │ ├── actions/
│ │ │ └── auth.ts
│ │ └── page.tsx
│ ├── proxy.ts
│ ├── components/
│ │ ├── RevenueChart.tsx
│ │ └── Skeletons.tsx
│ └── lib/
│ ├── auth-callback.ts
│ ├── auth.ts
│ ├── db.ts
│ ├── paystack.ts
│ ├── plan.ts
│ ├── pricing.ts
│ └── supabase.ts
├── supabase/
│ ├── schema.sql
│ ├── invoices.sql
│ ├── invoice_payments.sql
│ ├── payments.sql
│ └── protect-plan.sql


## 🔧 Getting Started

### Prerequisites

- Node.js 18+
- A [Supabase](https://supabase.com) account
- A [Paystack](https://paystack.com) account

### Installation

1. Clone the repository:
```bash
git clone https://github.com/FOLADAVE/Veltro.git
cd veltro
```

2. Install dependencies:
```bash
npm install
```

3. Create a `.env.local` file in the root directory:
```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY=your_paystack_public_key
PAYSTACK_SECRET_KEY=your_paystack_secret_key
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

4. In the Supabase SQL editor, set up the database:
   - **Fresh project:** run `schema.sql` once. It creates every table, index,
     policy, trigger, and function from scratch.
   - **Existing project:** do **not** run `schema.sql`. Run the incremental
     files instead:
     - `payments.sql` — payment references + idempotent Pro upgrades
     - `protect-plan.sql` — stops users from changing their own plan
     - `invoices.sql` — invoice numbers + payment timestamps
     - `invoice_payments.sql` — per-invoice payments (part payments), balance
       sync and backfill of already-paid invoices
      - `pro-features.sql` — business profile fields, line items, line-item total
        sync and database-enforced Free plan limits

5. In Supabase → Authentication → URL Configuration, add the auth callbacks to
   **Redirect URLs**:
   - `http://localhost:3000/auth/recovery`
   - `https://www.getveltro.com.ng/auth/recovery` (production)
   - `http://localhost:3000/auth/callback` and the production equivalent, if you
     later turn on email confirmation

6. Run the development server:
```bash
npm run dev
```

7. Open [http://localhost:3000](http://localhost:3000) in your browser.

> **Email delivery:** Supabase's built-in email service is rate-limited and
> meant for testing. Configure custom SMTP under Authentication → Emails before
> relying on password-reset emails in production.

## 💳 Test Paystack Payments

Turn on **Test mode** in the Paystack dashboard and use these details to try the checkout flow:

- **Card Number:** `4084 0840 8408 4081`
- **CVV:** `408`
- **PIN:** `0000`
- **OTP:** `123456`

## 🚢 Deployment

This project is deployed on [Vercel](https://vercel.com). To deploy your own instance:

1. Push your code to GitHub
2. Import the repository on Vercel
3. Add all environment variables
4. Deploy

## 👨‍💻 Author

**Folarin Obajenihi**
- GitHub: [@FOLADAVE](https://github.com/FOLADAVE)
- Live site: [getveltro.com.ng](https://www.getveltro.com.ng)

## 📄 License

This project is open source and available under the [MIT License](LICENSE).