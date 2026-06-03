# Sprout School Suite

![logoSprout](https://github.com/user-attachments/assets/1bdc1d1e-b149-4392-843b-4c8b5c017028)




## Description

The Daycare Management System is a comprehensive web application designed specifically for kindergartens and daycare centers in South Africa. Our goal is to simplify administrative tasks, improve record-keeping, and enhance overall efficiency in educational institutions.

This all-in-one solution offers a range of features to streamline day-to-day operations, allowing educators to focus more on teaching and less on paperwork.

## Key Features

- **Student Information Management**: Maintain detailed student profiles
- **Fee Management**: Track payments and generate monthly statements
- **Staff Management**: Keep organized records of teachers and staff
- **Class Management**: Create and manage class lists with ease
- **Financial Tracking**: Monitor income and expenses
- **Attendance Tracking**: Record and analyze student attendance

## Technology Stack

- Frontend & Backend: Next.js
- Language: TypeScript
- **Database: MongoDB**
- **Authentication: Clerk**
- Form Validation: Zod
- Styling: Tailwind CSS

## Installation

```bash
git clone https://github.com/yourusername/daycare-management-system.git
cd daycare-management-system
npm install
npm run dev
```

## Demo Setup

For a client-safe demo, point `MONGODB_URI` to a separate demo database and seed it with realistic dummy records:

```bash
npm run seed:demo -- --reset
```

The script creates demo users, staff, classes, students, fees, payments, salaries, groceries, petty cash, and fundraiser data. See [DEMO.md](./DEMO.md) for a recommended branch workflow and demo credentials setup.
