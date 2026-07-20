'use client'

import React, { useState, useEffect, useMemo } from "react"
import { motion } from "framer-motion"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Select1, SelectContent, SelectItem, SelectTrigger, SelectValue1 } from "@/components/ui/select"
import { PiggyBank, ShoppingCart, DollarSign, TrendingUp, TrendingDown, CreditCard, GraduationCap, Users, BookOpen, CalendarIcon, CakeIcon } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'
import { AppDispatch } from '@/lib/store'
import { fetchClasses, selectClasses, selectClassesStatus } from "@/lib/features/classes/classesSlice"
import { fetchEvents, selectEvents, selectEventsStatus } from "@/lib/features/events/eventsSlice"
import { fetchStudents, selectStudents, selectStudentsStatus } from "@/lib/features/students/studentsSlice"
import { fetchStuff, selectStuff, selectStuffStatus } from "@/lib/features/stuff/stuffSlice"
import { fetchTransactions, selectTransactions, selectTransactionsStatus } from "@/lib/features/transactions/transactionsSlice"
import { fetchPettyCash, selectPettyCash, selectPettyCashStatus } from "@/lib/features/pettyCash/pettyCashSlice"
import { fetchGroceries, selectGroceries, selectGroceriesStatus } from "@/lib/features/grocery/grocerySlice"
import { fetchSchoolFeesSetup, selectSchoolFeesSetup, selectSchoolFeesSetupStatus } from '@/lib/features/schoolFeesSetup/schoolFeesSetupSlice'
import { fetchStudentSchoolFees, selectStudentSchoolFees, selectStudentSchoolFeesStatus } from '@/lib/features/studentSchoolFees/studentSchoolFeesSlice'
import { useDispatch, useSelector } from "react-redux"
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts'
import { useGetStudentsQuery } from '@/lib/features/api/apiSlice'
import { getStudentFeeRegistrationYear } from "@/lib/utils";
import { getEffectiveStudentFeeRegistrations, isRegistrationMonthExempt } from "@/lib/fee-calculations";

const currencyFormatter = new Intl.NumberFormat("en-ZA", {
  style: "currency",
  currency: "ZAR",
  maximumFractionDigits: 2,
});

const pieColors = ["#0f766e", "#f59e0b"];

// Add this function before the Dashboard component
export default function Dashboard() {
  const dispatch = useDispatch<AppDispatch>()
  const students = useSelector(selectStudents)
  const studentStatus = useSelector(selectStudentsStatus)
  const classes = useSelector(selectClasses)
  const classesStatus = useSelector(selectClassesStatus)
  const stuff = useSelector(selectStuff)
  const stuffStatus = useSelector(selectStuffStatus)
  const transactions = useSelector(selectTransactions)
  const transactionsStatus = useSelector(selectTransactionsStatus)
  const events = useSelector(selectEvents)
  const eventsStatus = useSelector(selectEventsStatus)
  const pettyCash = useSelector(selectPettyCash)
  const pettyCashStatus = useSelector(selectPettyCashStatus)
  const grocery = useSelector(selectGroceries)
  const groceryStatus = useSelector(selectGroceriesStatus)
  const schoolFeesSetup = useSelector(selectSchoolFeesSetup)
  const schoolFeesSetupStatus = useSelector(selectSchoolFeesSetupStatus)
  const studentSchoolFees = useSelector(selectStudentSchoolFees)
  const studentSchoolFeesStatus = useSelector(selectStudentSchoolFeesStatus)

  const [sortPeriod, setSortPeriod] = useState("all")
  const [isLoading, setIsLoading] = useState(true)

  const {
    data: studentsData,
    isLoading: studentsLoading,
    error: studentsError
  } = useGetStudentsQuery({});

  // Add useEffect hooks to fetch available data only
  useEffect(() => {
    if (studentStatus === "idle") dispatch(fetchStudents());
    if (classesStatus === "idle") dispatch(fetchClasses());
    if (eventsStatus === "idle") dispatch(fetchEvents());
    if (stuffStatus === "idle") dispatch(fetchStuff());
    if (transactionsStatus === "idle") dispatch(fetchTransactions());
    if (pettyCashStatus === "idle") dispatch(fetchPettyCash());
    if (groceryStatus === "idle") dispatch(fetchGroceries());
    if (schoolFeesSetupStatus === "idle") dispatch(fetchSchoolFeesSetup());
    if (studentSchoolFeesStatus === "idle") dispatch(fetchStudentSchoolFees());
  }, [
    dispatch,
    studentStatus,
    classesStatus,
    eventsStatus,
    stuffStatus,
    transactionsStatus,
    pettyCashStatus,
    groceryStatus,
    schoolFeesSetupStatus,
    studentSchoolFeesStatus,
  ]);

  useEffect(() => {
    setIsLoading(
      studentStatus === "loading" ||
        classesStatus === "loading" ||
        eventsStatus === "loading" ||
        stuffStatus === "loading" ||
        transactionsStatus === "loading" ||
        pettyCashStatus === "loading" ||
        groceryStatus === "loading" ||
        schoolFeesSetupStatus === "loading" ||
        studentSchoolFeesStatus === "loading"
    );
  }, [
    studentStatus,
    classesStatus,
    eventsStatus,
    stuffStatus,
    transactionsStatus,
    pettyCashStatus,
    groceryStatus,
    schoolFeesSetupStatus,
    studentSchoolFeesStatus,
  ]);

  // Calculate financial data from existing data
  const totalRevenue = useMemo(
    () =>
      transactions.reduce((sum, t) => {
        const method = String(t.paymentMethod || "").toLowerCase();
        if (method.startsWith("competition credit")) return sum;
        return sum + (t.amount || 0);
      }, 0),
    [transactions]
  );
  
  const totalIncome = totalRevenue;
  
  const totalExpenses = useMemo(() => 
    pettyCash.reduce((sum, p) => sum + p.price, 0) + 
    grocery.reduce((sum, g) => sum + g.totalPaid, 0), 
    [pettyCash, grocery]
  );
  
  const totalOutstanding = useMemo(() => {
    const now = new Date();
    const endOfToday = new Date(now);
    endOfToday.setHours(23, 59, 59, 999);

    const generateAccruedBalance = (studentId: string) => {
      const fees = getEffectiveStudentFeeRegistrations(
        studentSchoolFees.filter((fee) => fee.studentId === studentId)
      )
        .sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime());

      const studentTransactions = transactions.filter((t) => {
        const paymentDate = new Date(t.paymentDate);
        return t.studentId === studentId && !Number.isNaN(paymentDate.getTime()) && paymentDate <= endOfToday;
      });

      const items: { date: string; debit: number; credit: number }[] = [];

      fees.forEach((fee) => {
        const startDate = new Date(fee.startDate);
        const endDate = new Date(fee.endDate);
        if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime()) || startDate > endOfToday) return;

        const plan = schoolFeesSetup.find((setup) => setup.$id === fee.schoolFeesRegId);
        if (plan?.registrationFee) {
          items.push({ date: startDate.toISOString(), debit: plan.registrationFee, credit: 0 });
        }

        if (fee.competitionWinner) {
          const compCredit = Math.max(0, (fee.totalFees || 0) - Number(plan?.registrationFee || 0));
          if (compCredit > 0) {
            items.push({ date: startDate.toISOString(), debit: 0, credit: compCredit });
          }
          return;
        }

        if (!isRegistrationMonthExempt(fee, startDate)) {
          items.push({ date: startDate.toISOString(), debit: fee.fees, credit: 0 });
        }
        const cursor = new Date(startDate);
        cursor.setMonth(cursor.getMonth() + 1);
        while (cursor <= endDate && cursor <= endOfToday) {
          if (!isRegistrationMonthExempt(fee, cursor)) {
            items.push({ date: cursor.toISOString(), debit: fee.fees, credit: 0 });
          }
          cursor.setMonth(cursor.getMonth() + 1);
        }
      });

      studentTransactions.forEach((t) => {
        items.push({ date: new Date(t.paymentDate).toISOString(), debit: 0, credit: t.amount || 0 });
      });

      items.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
      return items.reduce((sum, item) => sum + item.debit - item.credit, 0);
    };

    return students.reduce((sum, student) => sum + generateAccruedBalance(student.$id), 0);
  }, [students, studentSchoolFees, transactions, schoolFeesSetup]);

  const summaryCards = [
    { title: "Total Revenue", amount: totalRevenue, icon: DollarSign },
    { title: "Total Income", amount: totalIncome, icon: TrendingUp },
    { title: "Total Expenses", amount: totalExpenses, icon: TrendingDown },
    { title: "Total Outstanding", amount: totalOutstanding, icon: CreditCard },
  ]

  const filterDataByPeriod = (data: any[], period: string) => {
    const now = new Date()
    const startDate = new Date()
    
    switch (period) {
      case 'day':
        startDate.setHours(0, 0, 0, 0)
        break
      case 'week':
        startDate.setDate(now.getDate() - 7)
        break
      case 'month':
        startDate.setMonth(now.getMonth() - 1)
        break
      case 'year':
        startDate.setFullYear(now.getFullYear() - 1)
        break
      default:
        return data
    }

    return data.filter(item => new Date(item.paymentDate || item.date) >= startDate)
  }

  const filteredTransactions = filterDataByPeriod(transactions, sortPeriod)
  const filteredPettyCash = filterDataByPeriod(pettyCash, sortPeriod)
  const filteredGrocery = filterDataByPeriod(grocery, sortPeriod)

  const currentYear = new Date().getFullYear()
  const registeredStudentIds = new Set(
    studentSchoolFees
      .filter((fee) => getStudentFeeRegistrationYear(fee) === currentYear)
      .map((fee) => fee.studentId)
  )
  const registeredStudents = students.filter((student) => registeredStudentIds.has(student.$id))
  const unregisteredStudents = students.filter((student) => !registeredStudentIds.has(student.$id))

  const classData = classes.map(cls => ({
    name: cls.name,
    students: students.filter(student => student.studentClass === cls.$id).length
  })).sort((a, b) => b.students - a.students)

  const upcomingBirthdays = [...students, ...stuff]
    .filter(person => {
      const birthday = new Date(person.dateOfBirth)
      const today = new Date()
      const nextWeek = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000)
      birthday.setFullYear(today.getFullYear())
      return birthday >= today && birthday <= nextWeek
    })
    .sort((a, b) => new Date(a.dateOfBirth).getTime() - new Date(b.dateOfBirth).getTime())
    .map(person => {
      const birthday = new Date(person.dateOfBirth)
      const today = new Date()
      const currentYear = today.getFullYear()
      const birthYear = birthday.getFullYear()
      const age = currentYear - birthYear
      const day = birthday.getDate()
      const month = birthday.toLocaleString('default', { month: 'short' })
      return {
        ...person,
        turningAge: age + 1,
        day,
        month
      }
    })

  const outstandingFeesPercentage = totalOutstanding 
    ? (totalOutstanding / (totalRevenue + totalOutstanding)) * 100 
    : 0;

  const registrationStatusData = [
    { name: "Registered", value: registeredStudents.length },
    { name: "Unregistered", value: unregisteredStudents.length },
  ]

  // Comment out the useEffect that tries to fetch student school fees
  // useEffect(() => {
  //   if (studentSchoolFeesStatus === 'idle') dispatch(fetchStudentSchoolFees());
  // }, [dispatch, studentSchoolFeesStatus]);

  if (studentsError) {
    return (
      <Card className="border-red-200 bg-red-50/90 dark:border-red-900/70 dark:bg-red-950/35">
        <CardContent className="p-6 text-sm text-red-700 dark:text-red-200">
          The dashboard data could not be loaded. Please refresh the page and try again.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-8 px-1 pb-8">
      <motion.section
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative overflow-hidden rounded-[32px] border border-emerald-900/70 bg-[linear-gradient(135deg,#115e59,#14532d_55%,#78350f)] px-6 py-7 text-white shadow-[0_30px_80px_rgba(21,128,61,0.18)] sm:px-8"
      >
        <div className="absolute right-0 top-0 h-44 w-44 rounded-full bg-emerald-300/10 blur-3xl" />
        <div className="absolute bottom-[-3rem] left-[-2rem] h-40 w-40 rounded-full bg-amber-300/15 blur-3xl" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.28em] text-emerald-100/75">School operations overview</p>
            <h1 className="mb-3 pt-0 text-4xl text-white sm:text-5xl">Your daycare at a glance.</h1>
            <p className="max-w-xl text-sm text-emerald-50/80 sm:text-base">
              Track enrolment, fee collection, staffing, and daily operations from one clear workspace.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-3 lg:min-w-[430px]">
            <HeroTotal label="Revenue" loading={isLoading || studentsLoading} value={currencyFormatter.format(totalRevenue)} />
            <HeroTotal label="Students" loading={isLoading || studentsLoading} value={students.length.toLocaleString()} />
            <HeroTotal label="Outstanding" loading={isLoading || studentsLoading} value={currencyFormatter.format(totalOutstanding)} />
          </div>
        </div>
      </motion.section>
      
      {/* Quick Stats */}
      <section>
        <SectionHeading eyebrow="Live overview" title="Daycare totals" />
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
        <QuickStatCard
          icon={<GraduationCap className="h-6 w-6" />}
          title="Total Students"
          value={students.length}
          color="from-sky-500 to-cyan-400"
          loading={isLoading || studentsLoading}
        />
        <QuickStatCard
          icon={<Users className="h-6 w-6" />}
          title="Total Teachers"
          value={stuff.length}
          color="from-fuchsia-500 to-rose-400"
          loading={isLoading}
        />
        <QuickStatCard
          icon={<BookOpen className="h-6 w-6" />}
          title="Total Classes"
          value={classes.length}
          color="from-orange-500 to-amber-400"
          loading={isLoading}
        />
        <QuickStatCard
          icon={<CalendarIcon className="h-6 w-6" />}
          title="Upcoming Events"
          value={events.length}
          color="from-emerald-500 to-lime-400"
          loading={isLoading}
        />
        </div>
      </section>

      {/* Financial Summary */}
      <section>
        <SectionHeading eyebrow="Financial health" title="Income and balances" />
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
        {summaryCards.map((card, index) => (
          <motion.div
            key={card.title}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: index * 0.1 }}
          >
            <Card className="overflow-hidden border-slate-700 bg-gradient-to-br from-slate-950 via-emerald-950 to-emerald-900 text-white dark:border-slate-700">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <div>
                  <p className="text-xs uppercase tracking-[0.2em] text-emerald-100/55">Finance</p>
                  <CardTitle className="mt-2 text-lg font-medium text-white">{card.title}</CardTitle>
                </div>
                <div className="rounded-2xl border border-emerald-800/70 bg-emerald-950/50 p-3">
                  <card.icon className="h-5 w-5 opacity-90" />
                </div>
              </CardHeader>
              <CardContent>
                {isLoading ? <Skeleton className="h-9 w-36 bg-slate-800" /> : <div className="text-3xl font-bold">{currencyFormatter.format(card.amount)}</div>}
              </CardContent>
            </Card>
          </motion.div>
        ))}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Registration Status */}
        <Card className="overflow-hidden">
          <CardHeader className="border-b border-stone-200/80 bg-emerald-50/70 dark:border-slate-700 dark:bg-emerald-950/25">
            <CardTitle>Student Registration Status ({currentYear})</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? <ChartSkeleton /> : <ResponsiveContainer width="100%" height={300} className="dashboard-chart">
              <PieChart>
                <Pie
                  data={registrationStatusData}
                  cx="50%"
                  cy="50%"
                  innerRadius={58}
                  outerRadius={88}
                  paddingAngle={4}
                  dataKey="value"
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                  labelLine={false}
                  stroke="transparent"
                >
                  {registrationStatusData.map((entry, index) => <Cell key={entry.name} fill={pieColors[index]} />)}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>}
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {registrationStatusData.map((item, index) => (
                <div key={item.name} className="rounded-2xl border border-stone-200/80 bg-stone-50/80 px-4 py-3 dark:border-slate-700 dark:bg-slate-800/55">
                  <div className="flex items-center gap-2 text-sm text-stone-600 dark:text-slate-300">
                    <span className="h-3 w-3 rounded-full" style={{ backgroundColor: pieColors[index] }} />{item.name}
                  </div>
                  {isLoading ? <Skeleton className="mt-2 h-7 w-16" /> : <p className="mt-2 text-2xl font-semibold text-stone-900 dark:text-white">{item.value}</p>}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Class Distribution */}
        <Card className="overflow-hidden">
          <CardHeader className="border-b border-stone-200/80 bg-amber-50/70 dark:border-slate-700 dark:bg-amber-950/20">
            <CardTitle>Class Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? <ChartSkeleton /> : <ResponsiveContainer width="100%" height={300} className="dashboard-chart">
              <BarChart data={classData}>
                <defs><linearGradient id="classBarGradient" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#f59e0b" /><stop offset="100%" stopColor="#f97316" /></linearGradient></defs>
                <CartesianGrid strokeDasharray="4 8" vertical={false} />
                <XAxis dataKey="name" tickLine={false} axisLine={false} />
                <YAxis allowDecimals={false} tickLine={false} axisLine={false} />
                <Tooltip />
                <Bar dataKey="students" fill="url(#classBarGradient)" radius={[12, 12, 4, 4]} maxBarSize={54} />
              </BarChart>
            </ResponsiveContainer>}
            <div className="mt-3 rounded-2xl border border-amber-200/70 bg-amber-50/65 px-4 py-3 text-sm text-stone-600 dark:border-amber-900/50 dark:bg-amber-950/20 dark:text-slate-300">
              Highest enrolment: <span className="font-semibold text-stone-900 dark:text-white">{isLoading ? "Loading…" : classData[0]?.name ?? "No classes yet"}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Upcoming Birthdays */}
        <Card className="overflow-hidden">
          <CardHeader className="border-b border-stone-200/80 bg-rose-50/70 dark:border-slate-700 dark:bg-rose-950/20">
            <CardTitle>Upcoming Birthdays (Next 7 Days)</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? <ListSkeleton /> : upcomingBirthdays.length > 0 ? <ul className="space-y-3">
              {upcomingBirthdays.map((person, index) => (
                <li key={index} className="flex items-center justify-between gap-3 rounded-2xl border border-rose-200/70 bg-rose-50/55 px-4 py-3 dark:border-rose-900/45 dark:bg-rose-950/20">
                  <span className="flex items-center gap-3 text-sm"><CakeIcon className="h-5 w-5 text-pink-500" />{person.firstName} {person.surname}</span>
                  <span className="text-sm text-stone-500 dark:text-slate-400">{person.day} {person.month} • Turning {person.turningAge}</span>
                </li>
              ))}
            </ul> : <EmptyState message="No birthdays in the next 7 days." />}
          </CardContent>
        </Card>

        {/* Outstanding Fees */}
        <Card className="overflow-hidden">
          <CardHeader className="border-b border-stone-200/80 bg-orange-50/70 dark:border-slate-700 dark:bg-orange-950/20">
            <CardTitle>Outstanding Fees</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? <><Skeleton className="mb-5 h-12 w-32" /><Skeleton className="h-3 w-full" /><Skeleton className="mt-4 h-5 w-52" /></> : <>
              <div className="mb-4 text-4xl font-bold text-stone-900 dark:text-white">{outstandingFeesPercentage.toFixed(2)}%</div>
              <div className="h-3 w-full rounded-full bg-orange-100 dark:bg-slate-800"><motion.div initial={{ width: 0 }} animate={{ width: `${Math.min(outstandingFeesPercentage, 100)}%` }} className="h-3 rounded-full bg-gradient-to-r from-orange-400 to-red-500" /></div>
              <p className="mt-3 text-sm text-stone-600 dark:text-slate-300">Total Outstanding: {currencyFormatter.format(totalOutstanding)}</p>
            </>}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Recent Transactions */}
        <Card className="lg:col-span-2 overflow-hidden">
          <CardHeader className="border-b border-stone-200/80 bg-emerald-50/70 dark:border-slate-700 dark:bg-emerald-950/25">
            <div className="flex justify-between items-center">
              <CardTitle className="text-xl font-semibold text-emerald-900 dark:text-emerald-100">Recent Transactions</CardTitle>
              <Select1 value={sortPeriod} onValueChange={setSortPeriod}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue1 placeholder="Sort by period" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Time</SelectItem>
                  <SelectItem value="day">Today</SelectItem>
                  <SelectItem value="week">This Week</SelectItem>
                  <SelectItem value="month">This Month</SelectItem>
                  <SelectItem value="year">This Year</SelectItem>
                </SelectContent>
              </Select1>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="max-h-[400px] overflow-auto">
              <Table>
                <TableHeader className="sticky top-0 bg-emerald-50/95 dark:bg-slate-900/95">
                  <TableRow>
                    <TableHead className="w-[180px]">Student</TableHead>
                    <TableHead>Age</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isLoading ? <TableLoadingRows columns={5} /> : filteredTransactions.map((transaction) => (
                    <TableRow key={transaction.$id} className="hover:bg-emerald-50/65 dark:hover:bg-emerald-950/20">
                      <TableCell className="font-medium">{transaction.firstName} {transaction.surname}</TableCell>
                      <TableCell>
                        {students.find(student => student.$id === transaction.studentId)?.age || 'N/A'}
                      </TableCell>
                      <TableCell>{transaction.paymentMethod}</TableCell>
                      <TableCell>{new Date(transaction.paymentDate).toLocaleDateString()}</TableCell>
                      <TableCell className="text-right">R {transaction.amount.toFixed(2)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        {/* Expenses */}
        <Card className="overflow-hidden">
          <CardHeader className="border-b border-stone-200/80 bg-amber-50/70 dark:border-slate-700 dark:bg-amber-950/20">
            <CardTitle className="text-xl font-semibold text-amber-900 dark:text-amber-100">Expenses</CardTitle>
          </CardHeader>
          <CardContent className="p-4">
            <Tabs defaultValue="all">
              <TabsList className="grid w-full grid-cols-3 mb-4">
                <TabsTrigger value="all">All</TabsTrigger>
                <TabsTrigger value="pettyCash">Petty Cash</TabsTrigger>
                <TabsTrigger value="grocery">Grocery</TabsTrigger>
              </TabsList>
              <div className="mb-4 flex justify-between">
                <Dialog>
                  <DialogTrigger asChild>
                    <Button size="sm" variant="outline">
                      <PiggyBank className="h-4 w-4 mr-2" />
                      Petty Cash
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    {/* Petty Cash form would go here */}
                  </DialogContent>
                </Dialog>
                <Dialog>
                  <DialogTrigger asChild>
                    <Button size="sm" variant="outline">
                      <ShoppingCart className="h-4 w-4 mr-2" />
                      Grocery
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    {/* Grocery form would go here */}
                  </DialogContent>
                </Dialog>
              </div>
              <div className="max-h-[300px] overflow-auto">
                <TabsContent value="all">
                  <Table>
                    <TableHeader className="sticky top-0 bg-amber-50/95 dark:bg-slate-900/95">
                      <TableRow>
                        <TableHead>Type</TableHead>
                        <TableHead className="text-right">Total</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      <TableRow className="hover:bg-amber-50/60 dark:hover:bg-amber-950/20">
                        <TableCell>Grocery</TableCell>
                        <TableCell className="text-right">{isLoading ? <Skeleton className="ml-auto h-5 w-24" /> : currencyFormatter.format(filteredGrocery.reduce((acc, item) => acc + item.totalPaid, 0))}</TableCell>
                      </TableRow>
                      <TableRow className="hover:bg-amber-50/60 dark:hover:bg-amber-950/20">
                        <TableCell>Petty Cash</TableCell>
                        <TableCell className="text-right">{isLoading ? <Skeleton className="ml-auto h-5 w-24" /> : currencyFormatter.format(filteredPettyCash.reduce((acc, item) => acc + item.price, 0))}</TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </TabsContent>
                <TabsContent value="pettyCash">
                  <Table>
                    <TableHeader className="sticky top-0 bg-amber-50/95 dark:bg-slate-900/95">
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead>Description</TableHead>
                        <TableHead className="text-right">Amount</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredPettyCash.map((item) => (
                        <TableRow key={item.$id} className="hover:bg-amber-50/60 dark:hover:bg-amber-950/20">
                          <TableCell>{new Date(item.date).toLocaleDateString()}</TableCell>
                          <TableCell>{item.itemName}</TableCell>
                          <TableCell className="text-right">R {item.price.toFixed(2)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TabsContent>
                <TabsContent value="grocery">
                  <Table>
                    <TableHeader className="sticky top-0 bg-amber-50/95 dark:bg-slate-900/95">
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead>Summary</TableHead>
                        <TableHead className="text-right">Amount</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredGrocery.map((item) => (
                        <TableRow key={item.$id} className="hover:bg-amber-50/60 dark:hover:bg-amber-950/20">
                          <TableCell>{new Date(item.date).toLocaleDateString()}</TableCell>
                          <TableCell>{item.summery}</TableCell>
                          <TableCell className="text-right">R {item.totalPaid.toFixed(2)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TabsContent>
              </div>
            </Tabs>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

function SectionHeading({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <div className="mb-4">
      <p className="text-xs font-semibold uppercase tracking-[0.24em] text-emerald-700/70 dark:text-emerald-300/70">{eyebrow}</p>
      <h2 className="mt-1 text-2xl font-semibold text-stone-900 dark:text-slate-100">{title}</h2>
    </div>
  )
}

function HeroTotal({ label, value, loading }: { label: string; value: string; loading: boolean }) {
  return (
    <div className="rounded-2xl border border-emerald-800/70 bg-slate-950/20 px-4 py-3 backdrop-blur-sm">
      <p className="text-xs uppercase tracking-[0.2em] text-emerald-50/65">{label}</p>
      {loading ? <Skeleton className="mt-2 h-7 w-24 bg-emerald-950/70" /> : <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-2 text-2xl font-semibold">{value}</motion.p>}
    </div>
  )
}

function QuickStatCard({ icon, title, value, color, loading }: { icon: React.ReactNode; title: string; value: React.ReactNode; color: string; loading: boolean }) {
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
    <Card className="h-full overflow-hidden">
      <CardHeader className="flex flex-row items-center justify-between pb-3">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-stone-500 dark:text-slate-400">Overview</p>
          <CardTitle className="mt-2 text-lg font-medium">{title}</CardTitle>
        </div>
        <span className={`rounded-2xl bg-gradient-to-br ${color} p-3 text-white shadow-lg`}>{icon}</span>
      </CardHeader>
      <CardContent>
        {loading ? <Skeleton className="h-9 w-20" /> : <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="text-3xl font-bold">{value}</motion.div>}
      </CardContent>
    </Card>
    </motion.div>
  )
}

function ChartSkeleton() {
  return (
    <div className="flex h-[300px] items-end gap-4 px-4 pb-4 pt-10">
      {[44, 70, 52, 88, 64, 76].map((height, index) => <Skeleton key={index} className="flex-1" style={{ height: `${height}%` }} />)}
    </div>
  )
}

function ListSkeleton() {
  return <div className="space-y-3">{[0, 1, 2].map((item) => <Skeleton key={item} className="h-14 w-full rounded-2xl" />)}</div>
}

function EmptyState({ message }: { message: string }) {
  return <div className="rounded-2xl border border-dashed border-stone-300 bg-stone-50/70 px-4 py-10 text-center text-sm text-stone-500 dark:border-slate-700 dark:bg-slate-800/40 dark:text-slate-400">{message}</div>
}

function TableLoadingRows({ columns }: { columns: number }) {
  return <>{[0, 1, 2, 3].map((row) => <TableRow key={row}>{Array.from({ length: columns }, (_, column) => <TableCell key={column}><Skeleton className="h-5 w-full" /></TableCell>)}</TableRow>)}</>
}
