# Demo Setup Guide

## 1. Create a demo branch

This repository already has uncommitted changes, so create your demo branch intentionally before you start polishing the client version:

```bash
git switch -c demo/client-showcase
```

If you want the demo branch to start from the current `main` commit without carrying local edits, stash or commit your in-progress work first.

## 2. Use a separate demo database

Never point the demo at your live MongoDB database.

Recommended approach:

1. Duplicate your existing env file.
2. Change only the database and demo login values.
3. Keep the live and demo connection strings in different MongoDB databases or clusters.

Example env values:

```bash
MONGODB_URI="mongodb+srv://<user>:<password>@cluster.mongodb.net/daycare_dashboard_demo"
AUTH_SECRET="replace-with-a-long-random-secret"

DEMO_ADMIN_EMAIL="demo@sproutschoolsuite.local"
DEMO_ADMIN_PASSWORD="DemoPass123!"
DEMO_ADMIN_FULL_NAME="Nandi Mokoena"
```

## 3. Seed realistic dummy data

Run the demo seed from the project root:

```bash
npm run seed:demo -- --reset
```

What it creates:

- Admin, manager, and accountant demo users
- Teachers and admin staff
- Age-based classes
- Parents and students, including sibling links
- School fee plans and student fee registrations
- Payment history and registration transactions
- Staff salaries
- Grocery and petty cash expenses
- Fundraiser events and ticket transactions

The `--reset` flag clears the known app collections first, then rebuilds the dataset. Only use it against the demo database.

## 4. Demo login

The seed script prints the admin login after it completes.

Default fallback credentials:

```text
Email: demo.admin@sproutschoolsuite.local
Password: DemoPass123!
```

If `DEMO_ADMIN_*` values are set in your env file, those override the defaults.

## 5. Good demo storytelling

For client demos and recruiter walkthroughs, highlight:

- Student registration and guardian records
- Class assignment and fee setup
- Payment tracking and balances
- Staff records and salary history
- Expense tracking
- Fundraising/event management

## 6. Suggested next polish items

- Add a branded landing page or splash screen for the demo environment
- Replace school-specific names and logos if needed
- Add a few dashboard empty states and onboarding hints
- Prepare a short demo script with 3 to 5 flows you can show live
