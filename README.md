# Penn Field Intelligence Platform

A tablet-first web application for field sales teams to conduct store visits, complete surveys, audit planogram compliance, and report on retail intelligence.

Built with Next.js 14+, Supabase, Tailwind CSS, and shadcn/ui.

## Tech Stack

- **Frontend**: Next.js 14+ (App Router)
- **UI**: Tailwind CSS + shadcn/ui
- **Backend**: Supabase (Postgres + Auth + Storage + Realtime)
- **Hosting**: Vercel

## Setup

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd penn
   npm install
   ```

2. **Set up Supabase**
   - Go to [supabase.com](https://supabase.com) and create a new project
   - Copy the project URL and keys from Settings → API
   - Update `.env.local`:
     ```
     NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
     NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
     SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
     ```

3. **Create Database Schema**
   - Go to Supabase Dashboard → SQL Editor
   - Run the contents of `supabase/schema.sql`
   - Run the contents of `supabase/seed.sql`

4. **Create Test Users**
   ```bash
   node supabase/seed.js
   ```

5. **Start Development Server**
   ```bash
   npm run dev
   ```

## Test Users

After setup, you can login with these accounts:

- **Super Admin**: `admin@penn.com` / `password123`
- **Brand Admin**: `brand@penn.com` / `password123`
- **Manager**: `manager@penn.com` / `password123`
- **Agent**: `agent@penn.com` / `password123`

## Project Structure

- `src/app/` - Next.js app router pages
- `src/lib/` - Utility functions and Supabase client
- `docs/` - Specification and documentation

## Features Implemented ✅

- ✅ **Authentication & Authorization**: Email/password login with Supabase Auth
- ✅ **Role-Based Access Control**: super_admin, brand_admin, manager, agent roles
- ✅ **Database Schema**: Complete PostgreSQL schema with all required tables
- ✅ **Sample Data**: Test users, brand organizations, products, stores, surveys
- ✅ **Responsive UI**: Basic dashboard and login interface
- ✅ **Middleware**: Route protection and authentication checks

## Test Users

The application is now fully set up with test accounts:

- **Super Admin**: `admin@penn.com` / `password123`
- **Brand Admin**: `brand@penn.com` / `password123`
- **Manager**: `manager@penn.com` / `password123`
- **Agent**: `agent@penn.com` / `password123`

## Database Content

- 3 Brand Organizations (FUMI, IVG, Vape Local)
- Sample products, stores, addresses
- Pre-configured survey with questions
- Planogram data for compliance checking

## Next Steps

The foundation is complete! To finish the MVP, implement these features in order:

1. **Admin — Brand & Store Management**
2. **Admin — Survey Builder**
3. **Admin — Planogram Management**
4. **Agent — Store List & Visit Workflow**
5. **Activity Logging**
6. **Reporting Dashboard**

## Getting Started

First, run the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
