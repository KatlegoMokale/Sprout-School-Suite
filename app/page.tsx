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
import { RootState, AppDispatch } from '@/lib/store'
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
import { IStudentFeesSchema } from "@/lib/utils";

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
      const fees = studentSchoolFees
        .filter((fee) => fee.studentId === studentId)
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

        items.push({ date: startDate.toISOString(), debit: fee.fees, credit: 0 });
        const cursor = new Date(startDate);
        cursor.setMonth(cursor.getMonth() + 1);
        while (cursor <= endDate && cursor <= endOfToday) {
          items.push({ date: cursor.toISOString(), debit: fee.fees, credit: 0 });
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
    { title: "Total Revenue", amount: totalRevenue, icon: DollarSign, color: "bg-green-500" },
    { title: "Total Income", amount: totalIncome, icon: TrendingUp, color: "bg-green-400" },
    { title: "Total Expenses", amount: totalExpenses, icon: TrendingDown, color: "bg-red-500" },
    { title: "Total Outstanding", amount: totalOutstanding, icon: CreditCard, color: "bg-yellow-500" },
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
  const registeredStudents = students.filter(student => 
    transactions.some(transaction => 
      transaction.studentId === student.$id && 
      new Date(transaction.paymentDate).getFullYear() === currentYear
    )
  )
  const unregisteredStudents = students.filter(student => 
    !transactions.some(transaction => 
      transaction.studentId === student.$id && 
      new Date(transaction.paymentDate).getFullYear() === currentYear
    )
  )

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
  ];

  // Comment out the useEffect that tries to fetch student school fees
  // useEffect(() => {
  //   if (studentSchoolFeesStatus === 'idle') dispatch(fetchStudentSchoolFees());
  // }, [dispatch, studentSchoolFeesStatus]);

  if (studentsLoading || isLoading) {
    return <div>Loading...</div>;
  }

  if (studentsError) {
    return <div>Error loading data</div>;
  }

  return (
    <div className="space-y-8 px-1 pb-8">
      <section className="relative overflow-hidden rounded-[32px] border border-white/70 bg-[linear-gradient(135deg,rgba(17,94,89,0.97),rgba(20,83,45,0.92),rgba(120,53,15,0.92))] px-6 py-7 text-white shadow-[0_30px_80px_rgba(21,128,61,0.18)] sm:px-8">
        <div className="absolute right-0 top-0 h-44 w-44 rounded-full bg-white/10 blur-3xl" />
        <div className="absolute bottom-[-3rem] left-[-2rem] h-40 w-40 rounded-full bg-amber-200/20 blur-3xl" />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.28em] text-emerald-100/80">
              School operations overview
            </p>
            <h1 className="mb-3 pt-0 text-4xl text-white sm:text-5xl">A polished view of your daycare in motion.</h1>
            <p className="max-w-xl text-sm text-emerald-50/80 sm:text-base">
              Track enrolment, fee collection, staffing, and daily operations from one calm, client-ready dashboard.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-3 lg:min-w-[420px]">
            <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur-sm">
              <p className="text-xs uppercase tracking-[0.2em] text-emerald-50/70">Revenue</p>
              <p className="mt-2 text-2xl font-semibold">{currencyFormatter.format(totalRevenue)}</p>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur-sm">
              <p className="text-xs uppercase tracking-[0.2em] text-emerald-50/70">Students</p>
              <p className="mt-2 text-2xl font-semibold">{students.length}</p>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur-sm">
              <p className="text-xs uppercase tracking-[0.2em] text-emerald-50/70">Outstanding</p>
              <p className="mt-2 text-2xl font-semibold">{currencyFormatter.format(totalOutstanding)}</p>
            </div>
          </div>
        </div>
      </section>
      
      {/* Quick Stats */}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        <QuickStatCard
          icon={<GraduationCap className="h-6 w-6" />}
          title="Total Students"
          value={students.length}
          color="from-sky-500 to-cyan-400"
        />
        <QuickStatCard
          icon={<Users className="h-6 w-6" />}
          title="Total Teachers"
          value={stuff.length}
          color="from-fuchsia-500 to-rose-400"
        />
        <QuickStatCard
          icon={<BookOpen className="h-6 w-6" />}
          title="Total Classes"
          value={classes.length}
          color="from-orange-500 to-amber-400"
        />
        <QuickStatCard
          icon={<CalendarIcon className="h-6 w-6" />}
          title="Upcoming Events"
          value={events.length}
          color="from-emerald-500 to-lime-400"
        />
      </div>

      {/* Financial Summary */}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        {summaryCards.map((card, index) => (
          <motion.div
            key={card.title}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: index * 0.1 }}
          >
            <Card className="overflow-hidden border-none bg-gradient-to-br from-stone-950 via-emerald-950 to-emerald-900 text-white">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <div>
                  <p className="text-xs uppercase tracking-[0.2em] text-emerald-100/60">Finance</p>
                  <CardTitle className="mt-2 text-lg font-medium text-white">{card.title}</CardTitle>
                </div>
                <div className="rounded-2xl border border-white/10 bg-white/10 p-3">
                  <card.icon className="h-5 w-5 opacity-90" />
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{currencyFormatter.format(card.amount)}</div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Registration Status */}
        <Card className="overflow-hidden">
          <CardHeader className="border-b border-emerald-100/80 bg-gradient-to-r from-emerald-50 to-white">
            <CardTitle>Student Registration Status ({currentYear})</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <defs>
                  <filter id="pieGlow" x="-20%" y="-20%" width="140%" height="140%">
                    <feDropShadow dx="0" dy="10" stdDeviation="10" floodColor="#0f766e" floodOpacity="0.15" />
                  </filter>
                </defs>
                <Pie
                  data={registrationStatusData}
                  cx="50%"
                  cy="50%"
                  innerRadius={62}
                  outerRadius={92}
                  paddingAngle={4}
                  dataKey="value"
                  stroke="rgba(255,255,255,0.9)"
                  strokeWidth={5}
                  filter="url(#pieGlow)"
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                  labelLine={false}
                >
                  {
                    registrationStatusData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={pieColors[index % pieColors.length]} />
                    ))
                  }
                </Pie>
                <Tooltip
                  contentStyle={{
                    borderRadius: "18px",
                    border: "1px solid rgba(16, 185, 129, 0.15)",
                    background: "rgba(255, 255, 255, 0.95)",
                    boxShadow: "0 18px 48px rgba(15, 118, 110, 0.14)",
                  }}
                  formatter={(value: number) => [`${value} students`, "Count"]}
                />
                <text
                  x="50%"
                  y="46%"
                  textAnchor="middle"
                  dominantBaseline="middle"
                  className="fill-stone-400 text-[11px] uppercase tracking-[0.28em]"
                >
                  Total
                </text>
                <text
                  x="50%"
                  y="57%"
                  textAnchor="middle"
                  dominantBaseline="middle"
                  className="fill-stone-900 text-[28px] font-semibold"
                >
                  {students.length}
                </text>
              </PieChart>
            </ResponsiveContainer>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {registrationStatusData.map((item, index) => (
                <div key={item.name} className="rounded-2xl border border-stone-100 bg-stone-50/80 px-4 py-3">
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-full" style={{ backgroundColor: pieColors[index] }} />
                    <span className="text-sm font-medium text-stone-700">{item.name}</span>
                  </div>
                  <p className="mt-2 text-2xl font-semibold text-stone-900">{item.value}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Class Distribution */}
        <Card className="overflow-hidden">
          <CardHeader className="border-b border-amber-100/80 bg-gradient-to-r from-amber-50 to-white">
            <CardTitle>Class Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={classData}>
                <defs>
                  <linearGradient id="classBarGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#f59e0b" />
                    <stop offset="100%" stopColor="#f97316" />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="4 8" vertical={false} stroke="#f2e8d8" />
                <XAxis
                  dataKey="name"
                  tick={{ fill: "#6b7280", fontSize: 12 }}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: "#6b7280", fontSize: 12 }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  cursor={{ fill: "rgba(245, 158, 11, 0.08)" }}
                  contentStyle={{
                    borderRadius: "18px",
                    border: "1px solid rgba(245, 158, 11, 0.18)",
                    background: "rgba(255, 255, 255, 0.95)",
                    boxShadow: "0 18px 48px rgba(217, 119, 6, 0.14)",
                  }}
                  formatter={(value: number) => [`${value} students`, "Enrolled"]}
                />
                <Bar dataKey="students" fill="url(#classBarGradient)" radius={[14, 14, 6, 6]} maxBarSize={54} />
              </BarChart>
            </ResponsiveContainer>
            <div className="mt-4 rounded-2xl border border-amber-100 bg-amber-50/60 px-4 py-3 text-sm text-stone-600">
              Highest enrolment: <span className="font-semibold text-stone-900">{classData[0]?.name ?? "No classes yet"}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Upcoming Birthdays */}
        <Card className="overflow-hidden">
          <CardHeader className="border-b border-rose-100/80 bg-gradient-to-r from-rose-50 to-white">
            <CardTitle>Upcoming Birthdays (Next 7 Days)</CardTitle>
          </CardHeader>
          <CardContent>
            {upcomingBirthdays.length > 0 ? (
              <ul className="space-y-3">
                {upcomingBirthdays.map((person, index) => (
                  <li key={index} className="flex items-center justify-between rounded-2xl border border-rose-100 bg-rose-50/55 px-4 py-3">
                    <div className="flex items-center space-x-3">
                      <span className="rounded-xl bg-white p-2 shadow-sm">
                        <CakeIcon className="h-5 w-5 text-pink-500" />
                      </span>
                      <span className="text-sm text-stone-700">{person.firstName} {person.surname}</span>
                    </div>
                    <span className="text-sm font-medium text-stone-500">{person.day} {person.month} • Turning {person.turningAge}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="rounded-2xl border border-dashed border-stone-200 bg-stone-50 px-4 py-10 text-center text-sm text-stone-500">
                No birthdays in the next 7 days.
              </div>
            )}
          </CardContent>
        </Card>

        {/* Outstanding Fees */}
        <Card className="overflow-hidden">
          <CardHeader className="border-b border-orange-100/80 bg-gradient-to-r from-orange-50 to-white">
            <CardTitle>Outstanding Fees</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="mb-4 text-4xl font-bold text-stone-900">{outstandingFeesPercentage.toFixed(2)}%</div>
            <div className="h-3 w-full rounded-full bg-orange-100">
              <div className="h-3 rounded-full bg-gradient-to-r from-orange-400 to-red-500" style={{ width: `${outstandingFeesPercentage}%` }}></div>
            </div>
            <p className="mt-3 text-sm text-stone-600">Total Outstanding: {currencyFormatter.format(totalOutstanding)}</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Recent Transactions */}
        <Card className="lg:col-span-2 overflow-hidden">
          <CardHeader className="border-b border-emerald-100 bg-gradient-to-r from-emerald-50 to-white">
            <div className="flex justify-between items-center">
              <CardTitle className="text-xl font-semibold text-emerald-900">Recent Transactions</CardTitle>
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
                <TableHeader className="sticky top-0 bg-emerald-50/95 backdrop-blur">
                  <TableRow>
                    <TableHead className="w-[180px]">Student</TableHead>
                    <TableHead>Age</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredTransactions.map((transaction, index) => (
                    <TableRow key={transaction.$id} className="hover:bg-emerald-50/60">
                      <TableCell className="font-medium">{transaction.firstName} {transaction.surname}</TableCell>
                      <TableCell>
                        {students.find(student => student.$id === transaction.studentId)?.age || 'N/A'}
                      </TableCell>
                      <TableCell>{transaction.paymentMethod}</TableCell>
                      <TableCell>{new Date(transaction.paymentDate).toLocaleDateString()}</TableCell>
                      <TableCell className="text-right">{currencyFormatter.format(transaction.amount)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        {/* Expenses */}
        <Card className="overflow-hidden">
          <CardHeader className="border-b border-amber-100 bg-gradient-to-r from-amber-50 to-white">
            <CardTitle className="text-xl font-semibold text-amber-900">Expenses</CardTitle>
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
                    <TableHeader className="sticky top-0 bg-amber-50/95 backdrop-blur">
                      <TableRow>
                        <TableHead>Type</TableHead>
                        <TableHead className="text-right">Total</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      <TableRow className="hover:bg-amber-50/60">
                        <TableCell>Grocery</TableCell>
                        <TableCell className="text-right">{currencyFormatter.format(filteredGrocery.reduce((acc, item) => acc + item.totalPaid, 0))}</TableCell>
                      </TableRow>
                      <TableRow className="hover:bg-amber-50/60">
                        <TableCell>Petty Cash</TableCell>
                        <TableCell className="text-right">{currencyFormatter.format(filteredPettyCash.reduce((acc, item) => acc + item.price, 0))}</TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </TabsContent>
                <TabsContent value="pettyCash">
                  <Table>
                    <TableHeader className="sticky top-0 bg-amber-50/95 backdrop-blur">
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead>Description</TableHead>
                        <TableHead className="text-right">Amount</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredPettyCash.map((item) => (
                        <TableRow key={item.$id} className="hover:bg-amber-50/60">
                          <TableCell>{new Date(item.date).toLocaleDateString()}</TableCell>
                          <TableCell>{item.itemName}</TableCell>
                          <TableCell className="text-right">{currencyFormatter.format(item.price)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TabsContent>
                <TabsContent value="grocery">
                  <Table>
                    <TableHeader className="sticky top-0 bg-amber-50/95 backdrop-blur">
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead>Summary</TableHead>
                        <TableHead className="text-right">Amount</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredGrocery.map((item) => (
                        <TableRow key={item.$id} className="hover:bg-amber-50/60">
                          <TableCell>{new Date(item.date).toLocaleDateString()}</TableCell>
                          <TableCell>{item.summery}</TableCell>
                          <TableCell className="text-right">{currencyFormatter.format(item.totalPaid)}</TableCell>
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

function QuickStatCard({ icon, title, value, color }: { icon: React.ReactNode, title: string, value: React.ReactNode, color: string }) {
  return (
    <Card className={`overflow-hidden border-none bg-gradient-to-br ${color} text-white`}>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-white/70">Snapshot</p>
          <CardTitle className="mt-2 text-lg font-medium text-white">{title}</CardTitle>
        </div>
        <div className="rounded-2xl border border-white/20 bg-white/10 p-3">
          {icon}
        </div>
      </CardHeader>
      <CardContent>
        <div className="text-3xl font-bold">{value}</div>
      </CardContent>
    </Card>
  )
}
