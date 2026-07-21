'use client'

import React, { useEffect, useMemo } from "react"
import Link from "next/link"
import { motion } from "framer-motion"
import {
  ArrowRight,
  BookOpen,
  CakeIcon,
  CalendarIcon,
  CheckCircle2,
  Clock3,
  GraduationCap,
  ShieldCheck,
  UserRoundCheck,
  Users,
} from "lucide-react"
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { useDispatch, useSelector } from "react-redux"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { AppDispatch } from "@/lib/store"
import { fetchClasses, selectClasses, selectClassesStatus } from "@/lib/features/classes/classesSlice"
import { fetchEvents, selectEvents, selectEventsStatus } from "@/lib/features/events/eventsSlice"
import { fetchStudents, selectStudents, selectStudentsStatus } from "@/lib/features/students/studentsSlice"
import { fetchStuff, selectStuff, selectStuffStatus } from "@/lib/features/stuff/stuffSlice"
import { fetchTransactions, selectTransactions, selectTransactionsStatus } from "@/lib/features/transactions/transactionsSlice"
import { fetchSchoolFeesSetup, selectSchoolFeesSetup, selectSchoolFeesSetupStatus } from "@/lib/features/schoolFeesSetup/schoolFeesSetupSlice"
import { fetchStudentSchoolFees, selectStudentSchoolFees, selectStudentSchoolFeesStatus } from "@/lib/features/studentSchoolFees/studentSchoolFeesSlice"
import { calculateAccruedRegistrationBudget, getEffectiveStudentFeeRegistrations } from "@/lib/fee-calculations"
import { getStudentFeeRegistrationYear } from "@/lib/utils"

const paymentStatusColors = ["#0f766e", "#f59e0b", "#94a3b8"]

const transactionAllocationYear = (transaction: any) => {
  const importedYear = Number(transaction.importYear)
  if (Number.isInteger(importedYear)) return importedYear
  const paymentYear = Number(String(transaction.paymentDate || "").slice(0, 4))
  return Number.isInteger(paymentYear) ? paymentYear : 0
}

export default function Dashboard() {
  const dispatch = useDispatch<AppDispatch>()
  const students = useSelector(selectStudents)
  const studentStatus = useSelector(selectStudentsStatus)
  const classes = useSelector(selectClasses)
  const classesStatus = useSelector(selectClassesStatus)
  const staff = useSelector(selectStuff)
  const staffStatus = useSelector(selectStuffStatus)
  const transactions = useSelector(selectTransactions)
  const transactionsStatus = useSelector(selectTransactionsStatus)
  const events = useSelector(selectEvents)
  const eventsStatus = useSelector(selectEventsStatus)
  const schoolFeesSetup = useSelector(selectSchoolFeesSetup)
  const schoolFeesSetupStatus = useSelector(selectSchoolFeesSetupStatus)
  const studentSchoolFees = useSelector(selectStudentSchoolFees)
  const studentSchoolFeesStatus = useSelector(selectStudentSchoolFeesStatus)

  useEffect(() => {
    if (studentStatus === "idle") dispatch(fetchStudents())
    if (classesStatus === "idle") dispatch(fetchClasses())
    if (eventsStatus === "idle") dispatch(fetchEvents())
    if (staffStatus === "idle") dispatch(fetchStuff())
    if (transactionsStatus === "idle") dispatch(fetchTransactions())
    if (schoolFeesSetupStatus === "idle") dispatch(fetchSchoolFeesSetup())
    if (studentSchoolFeesStatus === "idle") dispatch(fetchStudentSchoolFees())
  }, [
    dispatch,
    studentStatus,
    classesStatus,
    eventsStatus,
    staffStatus,
    transactionsStatus,
    schoolFeesSetupStatus,
    studentSchoolFeesStatus,
  ])

  const isLoading = [
    studentStatus,
    classesStatus,
    eventsStatus,
    staffStatus,
    transactionsStatus,
    schoolFeesSetupStatus,
    studentSchoolFeesStatus,
  ].some((status) => status === "idle" || status === "loading")
  const hasError = [
    studentStatus,
    classesStatus,
    eventsStatus,
    staffStatus,
    transactionsStatus,
    schoolFeesSetupStatus,
    studentSchoolFeesStatus,
  ].some((status) => status === "failed")

  const currentYear = new Date().getFullYear()
  const effectiveCurrentRegistrations = useMemo(
    () =>
      getEffectiveStudentFeeRegistrations(
        studentSchoolFees.filter((registration) => getStudentFeeRegistrationYear(registration) === currentYear)
      ),
    [studentSchoolFees, currentYear]
  )
  const currentYearTransactions = useMemo(
    () => transactions.filter((transaction) => transactionAllocationYear(transaction) === currentYear),
    [transactions, currentYear]
  )

  const paymentStatus = useMemo(() => {
    const paymentsByStudent = new Map<string, number>()
    currentYearTransactions.forEach((transaction) => {
      const method = String(transaction.paymentMethod || "").toLowerCase()
      if (method.startsWith("competition credit")) return
      paymentsByStudent.set(
        transaction.studentId,
        (paymentsByStudent.get(transaction.studentId) || 0) + Math.max(0, Number(transaction.amount || 0))
      )
    })

    const balances = new Map<string, number>()
    effectiveCurrentRegistrations.forEach((registration) => {
      const plan = schoolFeesSetup.find((item) => item.$id === registration.schoolFeesRegId)
      const accrued = calculateAccruedRegistrationBudget(registration, plan).totalFees
      balances.set(registration.studentId, accrued - (paymentsByStudent.get(registration.studentId) || 0))
    })

    const paidStudentIds = new Set(
      [...balances.entries()].filter(([, balance]) => balance <= 0).map(([studentId]) => studentId)
    )
    const outstandingStudentIds = new Set(
      [...balances.entries()].filter(([, balance]) => balance > 0).map(([studentId]) => studentId)
    )

    return { balances, paidStudentIds, outstandingStudentIds }
  }, [currentYearTransactions, effectiveCurrentRegistrations, schoolFeesSetup])

  const registeredStudentIds = new Set(effectiveCurrentRegistrations.map((registration) => registration.studentId))
  const registeredStudents = students.filter((student) => registeredStudentIds.has(student.$id))
  const unregisteredStudents = students.filter((student) => !registeredStudentIds.has(student.$id))
  const specialArrangementCount = effectiveCurrentRegistrations.filter(
    (registration) =>
      registration.competitionWinner ||
      registration.fullExemption ||
      Boolean(registration.exemptedMonths?.length) ||
      (registration.discountType && registration.discountType !== "none" && Number(registration.discountValue || 0) > 0)
  ).length

  const paymentStatusData = [
    { name: "Paid / current", value: paymentStatus.paidStudentIds.size },
    { name: "Needs follow-up", value: paymentStatus.outstandingStudentIds.size },
    { name: "Not registered", value: unregisteredStudents.length },
  ]
  const classData = classes
    .map((classroom) => ({
      name: classroom.name,
      students: students.filter((student) => student.studentClass === classroom.$id).length,
    }))
    .sort((left, right) => right.students - left.students)

  const upcomingBirthdays = [...students, ...staff]
    .flatMap((person) => {
      const originalBirthday = new Date(person.dateOfBirth)
      if (Number.isNaN(originalBirthday.getTime())) return []
      const today = new Date()
      const birthday = new Date(today.getFullYear(), originalBirthday.getMonth(), originalBirthday.getDate())
      if (birthday < today) birthday.setFullYear(today.getFullYear() + 1)
      const nextWeek = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000)
      if (birthday > nextWeek) return []
      return [{
        ...person,
        turningAge: birthday.getFullYear() - originalBirthday.getFullYear(),
        day: birthday.getDate(),
        month: birthday.toLocaleString("en-ZA", { month: "short" }),
      }]
    })
    .sort((left, right) => left.day - right.day)

  const recentPaymentActivity = [...currentYearTransactions]
    .sort((left, right) => new Date(right.paymentDate).getTime() - new Date(left.paymentDate).getTime())
    .slice(0, 8)
  const getStudentName = (studentId: string) => {
    const student = students.find((item) => item.$id === studentId)
    return student ? `${student.firstName} ${student.surname}` : "Unknown student"
  }

  if (hasError) {
    return (
      <Card className="border-red-200 bg-red-50/90 dark:border-red-900/70 dark:bg-red-950/35">
        <CardContent className="p-6 text-sm text-red-700 dark:text-red-200">
          The dashboard data could not be loaded. Please refresh the page and try again.
        </CardContent>
      </Card>
    )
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
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.28em] text-emerald-100/75">Daily operations overview</p>
            <h1 className="mb-3 pt-0 text-4xl text-white sm:text-5xl">Everything needing attention today.</h1>
            <p className="max-w-xl text-sm text-emerald-50/80 sm:text-base">
              Monitor enrolment, payment participation, classrooms, staff, and upcoming moments without exposing financial values.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-3 lg:min-w-[430px]">
            <HeroTotal label="Students" loading={isLoading} value={students.length.toLocaleString()} />
            <HeroTotal label="Registered" loading={isLoading} value={registeredStudents.length.toLocaleString()} />
            <HeroTotal label="Paid / current" loading={isLoading} value={paymentStatus.paidStudentIds.size.toLocaleString()} />
          </div>
        </div>
      </motion.section>

      <section>
        <SectionHeading eyebrow="Live overview" title="Daycare totals" />
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          <QuickStatCard icon={<GraduationCap className="h-6 w-6" />} title="Total Students" value={students.length} color="from-sky-500 to-cyan-400" loading={isLoading} />
          <QuickStatCard icon={<Users className="h-6 w-6" />} title="Staff Members" value={staff.length} color="from-fuchsia-500 to-rose-400" loading={isLoading} />
          <QuickStatCard icon={<BookOpen className="h-6 w-6" />} title="Active Classes" value={classes.length} color="from-orange-500 to-amber-400" loading={isLoading} />
          <QuickStatCard icon={<CalendarIcon className="h-6 w-6" />} title="Upcoming Events" value={events.length} color="from-emerald-500 to-lime-400" loading={isLoading} />
        </div>
      </section>

      <section>
        <SectionHeading eyebrow="Fee participation" title={`${currentYear} account readiness`} />
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          <InsightCard icon={UserRoundCheck} title="Registered" value={registeredStudents.length} detail="Students with a current-year registration" tone="emerald" loading={isLoading} />
          <InsightCard icon={CheckCircle2} title="Paid / Current" value={paymentStatus.paidStudentIds.size} detail="No accrued balance requiring follow-up" tone="blue" loading={isLoading} />
          <InsightCard icon={Clock3} title="Needs Follow-up" value={paymentStatus.outstandingStudentIds.size} detail="Accounts requiring an admin check-in" tone="amber" loading={isLoading} />
          <InsightCard icon={ShieldCheck} title="Special Arrangements" value={specialArrangementCount} detail="Discount, exemption, or competition rules" tone="purple" loading={isLoading} />
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="overflow-hidden">
          <CardHeader className="border-b border-stone-200/80 bg-emerald-50/70 dark:border-slate-700 dark:bg-emerald-950/25">
            <CardTitle>Payment Participation ({currentYear})</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? <ChartSkeleton /> : <ResponsiveContainer width="100%" height={300} className="dashboard-chart">
              <PieChart>
                <Pie data={paymentStatusData} cx="50%" cy="50%" innerRadius={58} outerRadius={88} paddingAngle={4} dataKey="value" label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`} labelLine={false} stroke="transparent">
                  {paymentStatusData.map((entry, index) => <Cell key={entry.name} fill={paymentStatusColors[index]} />)}
                </Pie>
                <Tooltip formatter={(value: number) => [`${value} students`, "Count"]} />
              </PieChart>
            </ResponsiveContainer>}
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              {paymentStatusData.map((item, index) => (
                <div key={item.name} className="rounded-2xl border border-stone-200/80 bg-stone-50/80 px-4 py-3 dark:border-slate-700 dark:bg-slate-800/55">
                  <div className="flex items-center gap-2 text-sm text-stone-600 dark:text-slate-300"><span className="h-3 w-3 rounded-full" style={{ backgroundColor: paymentStatusColors[index] }} />{item.name}</div>
                  {isLoading ? <Skeleton className="mt-2 h-7 w-16" /> : <p className="mt-2 text-2xl font-semibold">{item.value}</p>}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="overflow-hidden">
          <CardHeader className="border-b border-stone-200/80 bg-amber-50/70 dark:border-slate-700 dark:bg-amber-950/20"><CardTitle>Class Distribution</CardTitle></CardHeader>
          <CardContent>
            {isLoading ? <ChartSkeleton /> : <ResponsiveContainer width="100%" height={300} className="dashboard-chart">
              <BarChart data={classData}>
                <defs><linearGradient id="classBarGradient" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#f59e0b" /><stop offset="100%" stopColor="#f97316" /></linearGradient></defs>
                <CartesianGrid strokeDasharray="4 8" vertical={false} />
                <XAxis dataKey="name" tickLine={false} axisLine={false} />
                <YAxis allowDecimals={false} tickLine={false} axisLine={false} />
                <Tooltip formatter={(value: number) => [`${value} students`, "Enrolled"]} />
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
        <Card className="overflow-hidden">
          <CardHeader className="border-b border-stone-200/80 bg-rose-50/70 dark:border-slate-700 dark:bg-rose-950/20"><CardTitle>Upcoming Birthdays (Next 7 Days)</CardTitle></CardHeader>
          <CardContent>
            {isLoading ? <ListSkeleton /> : upcomingBirthdays.length > 0 ? (
              <ul className="space-y-3">{upcomingBirthdays.map((person, index) => (
                <li key={`${person.firstName}-${person.surname}-${index}`} className="flex items-center justify-between gap-3 rounded-2xl border border-rose-200/70 bg-rose-50/55 px-4 py-3 dark:border-rose-900/45 dark:bg-rose-950/20">
                  <span className="flex items-center gap-3 text-sm"><CakeIcon className="h-5 w-5 text-pink-500" />{person.firstName} {person.surname}</span>
                  <span className="text-sm text-stone-500 dark:text-slate-400">{person.day} {person.month} • Turning {person.turningAge}</span>
                </li>
              ))}</ul>
            ) : <EmptyState message="No birthdays in the next 7 days." />}
          </CardContent>
        </Card>

        <Card className="overflow-hidden">
          <CardHeader className="border-b border-stone-200/80 bg-sky-50/70 dark:border-slate-700 dark:bg-sky-950/20"><CardTitle>Admin Focus</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <AdminAction label="Payment follow-ups" count={paymentStatus.outstandingStudentIds.size} href="/school-fees" detail="Review accounts needing attention" />
            <AdminAction label="Registration follow-ups" count={unregisteredStudents.length} href="/students/registration" detail={`Complete ${currentYear} registrations`} />
            <AdminAction label="Classes with no students" count={classData.filter((item) => item.students === 0).length} href="/manage-school" detail="Review unused or new classrooms" />
          </CardContent>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <CardHeader className="border-b border-stone-200/80 bg-emerald-50/70 dark:border-slate-700 dark:bg-emerald-950/25">
          <div className="flex items-center justify-between gap-4"><CardTitle>Recent Payment Activity</CardTitle><Link href="/finances" className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-700 hover:text-emerald-900 dark:text-emerald-300">Open financial analytics <ArrowRight className="h-4 w-4" /></Link></div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader className="bg-emerald-50/80 dark:bg-slate-900"><TableRow><TableHead>Student</TableHead><TableHead>Payment Type</TableHead><TableHead>Fee Period</TableHead><TableHead>Date Recorded</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
            <TableBody>
              {isLoading ? <TableLoadingRows columns={5} /> : recentPaymentActivity.length > 0 ? recentPaymentActivity.map((transaction: any) => {
                const paymentDate = new Date(transaction.paymentDate)
                const isPrepaid = !Number.isNaN(paymentDate.getTime()) && paymentDate > new Date()
                return (
                  <TableRow key={transaction.$id} className="hover:bg-emerald-50/60 dark:hover:bg-emerald-950/20">
                    <TableCell className="font-medium">{getStudentName(transaction.studentId)}</TableCell>
                    <TableCell className="capitalize">{String(transaction.feeType || "school-fees").replace(/-/g, " ")}</TableCell>
                    <TableCell>{transaction.importPeriod === "REGISTRATION" ? "Registration" : transaction.importPeriod ? `Month ${transaction.importPeriod}` : currentYear}</TableCell>
                    <TableCell>{paymentDate.toLocaleDateString("en-ZA")}</TableCell>
                    <TableCell><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${isPrepaid ? "bg-blue-100 text-blue-700 dark:bg-blue-950/50 dark:text-blue-200" : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-200"}`}>{isPrepaid ? "Prepaid" : "Recorded"}</span></TableCell>
                  </TableRow>
                )
              }) : <TableRow><TableCell colSpan={5} className="py-10 text-center text-stone-500">No payment activity recorded for {currentYear}.</TableCell></TableRow>}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}

function SectionHeading({ eyebrow, title }: { eyebrow: string; title: string }) {
  return <div className="mb-4"><p className="text-xs font-semibold uppercase tracking-[0.24em] text-emerald-700/70 dark:text-emerald-300/70">{eyebrow}</p><h2 className="mt-1 text-2xl font-semibold text-stone-900 dark:text-slate-100">{title}</h2></div>
}

function HeroTotal({ label, value, loading }: { label: string; value: string; loading: boolean }) {
  return <div className="rounded-2xl border border-emerald-800/70 bg-slate-950/20 px-4 py-3 backdrop-blur-sm"><p className="text-xs uppercase tracking-[0.2em] text-emerald-50/65">{label}</p>{loading ? <Skeleton className="mt-2 h-7 w-24 bg-emerald-950/70" /> : <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-2 text-2xl font-semibold">{value}</motion.p>}</div>
}

function QuickStatCard({ icon, title, value, color, loading }: { icon: React.ReactNode; title: string; value: React.ReactNode; color: string; loading: boolean }) {
  return <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}><Card className="h-full overflow-hidden"><CardHeader className="flex flex-row items-center justify-between pb-3"><div><p className="text-xs uppercase tracking-[0.18em] text-stone-500 dark:text-slate-400">Overview</p><CardTitle className="mt-2 text-lg font-medium">{title}</CardTitle></div><span className={`rounded-2xl bg-gradient-to-br ${color} p-3 text-white shadow-lg`}>{icon}</span></CardHeader><CardContent>{loading ? <Skeleton className="h-9 w-20" /> : <div className="text-3xl font-bold">{value}</div>}</CardContent></Card></motion.div>
}

const insightTones = {
  emerald: "from-emerald-500 to-teal-400",
  blue: "from-blue-500 to-cyan-400",
  amber: "from-amber-500 to-orange-400",
  purple: "from-violet-500 to-fuchsia-400",
}

function InsightCard({ icon: Icon, title, value, detail, tone, loading }: { icon: React.ComponentType<{ className?: string }>; title: string; value: number; detail: string; tone: keyof typeof insightTones; loading: boolean }) {
  return <Card className="overflow-hidden"><CardContent className="flex items-start gap-4 p-5"><span className={`rounded-2xl bg-gradient-to-br ${insightTones[tone]} p-3 text-white shadow-lg`}><Icon className="h-5 w-5" /></span><div className="min-w-0"><p className="text-sm font-semibold text-stone-600 dark:text-slate-300">{title}</p>{loading ? <Skeleton className="mt-2 h-8 w-16" /> : <p className="mt-1 text-3xl font-bold">{value}</p>}<p className="mt-2 text-xs leading-5 text-stone-500 dark:text-slate-400">{detail}</p></div></CardContent></Card>
}

function AdminAction({ label, count, href, detail }: { label: string; count: number; href: string; detail: string }) {
  return <Link href={href} className="group flex items-center justify-between gap-4 rounded-2xl border border-stone-200/80 bg-stone-50/70 p-4 transition hover:border-emerald-300 hover:bg-emerald-50/70 dark:border-slate-700 dark:bg-slate-800/45 dark:hover:border-emerald-800 dark:hover:bg-emerald-950/25"><div><p className="font-semibold">{label}</p><p className="mt-1 text-xs text-stone-500 dark:text-slate-400">{detail}</p></div><div className="flex items-center gap-3"><span className="text-2xl font-bold">{count}</span><ArrowRight className="h-4 w-4 text-stone-400 transition group-hover:translate-x-1 group-hover:text-emerald-600" /></div></Link>
}

function ChartSkeleton() {
  return <div className="flex h-[300px] items-end gap-4 px-4 pb-4 pt-10">{[44, 70, 52, 88, 64, 76].map((height, index) => <Skeleton key={index} className="flex-1" style={{ height: `${height}%` }} />)}</div>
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
