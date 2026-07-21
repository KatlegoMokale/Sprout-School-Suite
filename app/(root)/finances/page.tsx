"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { motion } from "framer-motion"
import {
  Activity,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  CircleDollarSign,
  Clock3,
  CreditCard,
  Landmark,
  PiggyBank,
  ReceiptText,
  ShoppingCart,
  TrendingDown,
  TrendingUp,
  WalletCards,
} from "lucide-react"
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import PettyCash from "@/components/ui/pettyCash"
import Grocery from "@/components/ui/grocery"
import PinLock from "@/components/ui/PinLock"
import {
  calculateAccruedRegistrationBudget,
  getEffectiveStudentFeeRegistrations,
  SCHOOL_MONTHS,
} from "@/lib/fee-calculations"
import { getStudentFeeRegistrationYear, type ISchoolFees, type IStudentFeesSchema } from "@/lib/utils"

interface Transaction {
  $id: string
  studentId: string
  paymentMethod: string
  paymentDate: string
  amount: number
  feeType: "registration" | "re-registration" | "school-fees"
  importYear?: number
  importPeriod?: string
}

interface Student {
  $id: string
  firstName: string
  surname: string
  studentClass?: string
}

interface Classroom {
  $id: string
  name: string
}

interface PettyCashItem {
  $id: string
  date: string
  itemName: string
  price: number
  category?: string
}

interface GroceryItem {
  $id: string
  date: string
  summery: string
  totalPaid: number
  store?: string
}

const currencyFormatter = new Intl.NumberFormat("en-ZA", {
  style: "currency",
  currency: "ZAR",
  maximumFractionDigits: 2,
})

const compactCurrencyFormatter = new Intl.NumberFormat("en-ZA", {
  style: "currency",
  currency: "ZAR",
  notation: "compact",
  maximumFractionDigits: 1,
})

const statusColors = ["#0f766e", "#f59e0b", "#3b82f6"]
const methodColors = ["#0f766e", "#f59e0b", "#6366f1", "#ec4899", "#64748b"]

const getTransactionYear = (transaction: Transaction) => {
  if (Number.isInteger(transaction.importYear)) return Number(transaction.importYear)
  const year = Number(String(transaction.paymentDate || "").slice(0, 4))
  return Number.isInteger(year) ? year : 0
}

const normalizePaymentMethod = (method: string) => {
  const value = String(method || "Unknown").toLowerCase()
  if (value.includes("eft") || value.includes("transfer")) return "EFT / Transfer"
  if (value.includes("cash")) return "Cash"
  if (value.includes("card")) return "Card"
  if (value.includes("workbook") || value.includes("import")) return "Workbook Imports"
  return method || "Other"
}

export default function FinancialDashboard() {
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [students, setStudents] = useState<Student[]>([])
  const [classes, setClasses] = useState<Classroom[]>([])
  const [studentFees, setStudentFees] = useState<IStudentFeesSchema[]>([])
  const [schoolFees, setSchoolFees] = useState<ISchoolFees[]>([])
  const [pettyCash, setPettyCash] = useState<PettyCashItem[]>([])
  const [grocery, setGrocery] = useState<GroceryItem[]>([])
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear())
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchData = useCallback(async () => {
    try {
      setIsLoading(true)
      setError(null)
      const responses = await Promise.all([
        fetch("/api/fee-transactions"),
        fetch("/api/students"),
        fetch("/api/class"),
        fetch("/api/student-fees"),
        fetch("/api/school-fees"),
        fetch("/api/petty-cash"),
        fetch("/api/groceries"),
      ])
      if (responses.some((response) => !response.ok)) throw new Error("Failed to fetch finance data")

      const [transactionsData, studentsData, classesData, studentFeesData, schoolFeesData, pettyCashData, groceryData] = await Promise.all(
        responses.map((response) => response.json())
      )
      setTransactions(transactionsData)
      setStudents(studentsData)
      setClasses(classesData)
      setStudentFees(studentFeesData)
      setSchoolFees(schoolFeesData)
      setPettyCash(pettyCashData)
      setGrocery(groceryData)
    } catch (fetchError) {
      console.error("Error fetching finance data:", fetchError)
      setError("Finance information could not be loaded. Please refresh and try again.")
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  const availableYears = useMemo(() => {
    const years = new Set<number>([new Date().getFullYear()])
    schoolFees.forEach((plan) => years.add(Number(plan.year)))
    studentFees.forEach((registration) => years.add(getStudentFeeRegistrationYear(registration)))
    transactions.forEach((transaction) => years.add(getTransactionYear(transaction)))
    return [...years].filter((year) => Number.isInteger(year) && year >= 2000).sort((left, right) => right - left)
  }, [schoolFees, studentFees, transactions])

  const analytics = useMemo(() => {
    const yearTransactions = transactions.filter((transaction) => getTransactionYear(transaction) === selectedYear)
    const effectiveRegistrations = getEffectiveStudentFeeRegistrations(
      studentFees.filter((registration) => getStudentFeeRegistrationYear(registration) === selectedYear)
    )
    const paymentsByStudent = new Map<string, number>()
    yearTransactions.forEach((transaction) => {
      if (String(transaction.paymentMethod || "").toLowerCase().startsWith("competition credit")) return
      paymentsByStudent.set(
        transaction.studentId,
        (paymentsByStudent.get(transaction.studentId) || 0) + Math.max(0, Number(transaction.amount || 0))
      )
    })

    const accountRows = effectiveRegistrations.map((registration) => {
      const plan = schoolFees.find((item) => item.$id === registration.schoolFeesRegId)
      const budget = calculateAccruedRegistrationBudget(registration, plan)
      const paid = paymentsByStudent.get(registration.studentId) || 0
      return {
        studentId: registration.studentId,
        billed: budget.totalFees,
        paid,
        balance: budget.totalFees - paid,
        specialArrangement: Boolean(
          registration.competitionWinner ||
          registration.fullExemption ||
          registration.exemptedMonths?.length ||
          (registration.discountType && registration.discountType !== "none" && registration.discountValue)
        ),
      }
    })

    const totalCollected = yearTransactions.reduce((sum, transaction) => {
      const method = String(transaction.paymentMethod || "").toLowerCase()
      return method.startsWith("competition credit") ? sum : sum + Math.max(0, Number(transaction.amount || 0))
    }, 0)
    const totalBilled = accountRows.reduce((sum, account) => sum + account.billed, 0)
    const totalOutstanding = accountRows.reduce((sum, account) => sum + Math.max(0, account.balance), 0)
    const prepaidCredit = accountRows.reduce((sum, account) => sum + Math.max(0, -account.balance), 0)
    const paidUpCount = accountRows.filter((account) => account.balance <= 0).length
    const followUpCount = accountRows.filter((account) => account.balance > 0).length
    const partialCount = accountRows.filter((account) => account.paid > 0 && account.balance > 0).length
    const unpaidCount = accountRows.filter((account) => account.paid <= 0 && account.balance > 0).length
    const collectionRate = totalBilled > 0 ? Math.min(100, (totalCollected / totalBilled) * 100) : 0

    const yearPettyCash = pettyCash.filter((item) => new Date(item.date).getFullYear() === selectedYear)
    const yearGrocery = grocery.filter((item) => new Date(item.date).getFullYear() === selectedYear)
    const totalExpenses =
      yearPettyCash.reduce((sum, item) => sum + Number(item.price || 0), 0) +
      yearGrocery.reduce((sum, item) => sum + Number(item.totalPaid || 0), 0)

    const timeline = [
      { name: "Before year", received: 0, futureDated: 0 },
      ...SCHOOL_MONTHS.map((month) => ({ name: month.slice(0, 3), received: 0, futureDated: 0 })),
      { name: "After year", received: 0, futureDated: 0 },
    ]
    const now = new Date()
    yearTransactions.forEach((transaction) => {
      const paymentDate = new Date(transaction.paymentDate)
      if (Number.isNaN(paymentDate.getTime())) return
      const paymentYear = paymentDate.getFullYear()
      const index = paymentYear < selectedYear ? 0 : paymentYear > selectedYear ? 13 : paymentDate.getMonth() + 1
      const key = paymentDate > now ? "futureDated" : "received"
      timeline[index][key] += Math.max(0, Number(transaction.amount || 0))
    })

    const coverageByMonth = SCHOOL_MONTHS.map((month, index) => ({ name: month.slice(0, 3), amount: 0, payments: 0 }))
    yearTransactions.forEach((transaction) => {
      const period = Number(transaction.importPeriod)
      const paymentDate = new Date(transaction.paymentDate)
      const monthIndex = Number.isInteger(period) && period >= 1 && period <= 12
        ? period - 1
        : !Number.isNaN(paymentDate.getTime())
        ? paymentDate.getMonth()
        : -1
      if (monthIndex < 0 || transaction.feeType !== "school-fees") return
      coverageByMonth[monthIndex].amount += Math.max(0, Number(transaction.amount || 0))
      coverageByMonth[monthIndex].payments += 1
    })

    const methodTotals = new Map<string, number>()
    yearTransactions.forEach((transaction) => {
      const method = normalizePaymentMethod(transaction.paymentMethod)
      methodTotals.set(method, (methodTotals.get(method) || 0) + Math.max(0, Number(transaction.amount || 0)))
    })
    const paymentMethods = [...methodTotals.entries()]
      .map(([name, value]) => ({ name, value }))
      .sort((left, right) => right.value - left.value)

    const dateTotals = new Map<string, { amount: number; payments: number }>()
    yearTransactions.forEach((transaction) => {
      const date = String(transaction.paymentDate || "").slice(0, 10)
      if (!date) return
      const current = dateTotals.get(date) || { amount: 0, payments: 0 }
      current.amount += Math.max(0, Number(transaction.amount || 0))
      current.payments += 1
      dateTotals.set(date, current)
    })
    const topCollectionDates = [...dateTotals.entries()]
      .map(([date, values]) => ({ date, ...values }))
      .sort((left, right) => right.amount - left.amount)
      .slice(0, 7)

    const dayTotals = new Map<number, number>()
    yearTransactions.forEach((transaction) => {
      const date = new Date(transaction.paymentDate)
      if (Number.isNaN(date.getTime())) return
      dayTotals.set(date.getDate(), (dayTotals.get(date.getDate()) || 0) + 1)
    })
    const busiestPaymentDay = [...dayTotals.entries()].sort((left, right) => right[1] - left[1])[0]

    const currentMonthCollected = yearTransactions
      .filter((transaction) => {
        const date = new Date(transaction.paymentDate)
        return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth()
      })
      .reduce((sum, transaction) => sum + Number(transaction.amount || 0), 0)
    const preYearPayments = timeline[0].received + timeline[0].futureDated
    const futureDatedPayments = yearTransactions
      .filter((transaction) => new Date(transaction.paymentDate) > now)
      .reduce((sum, transaction) => sum + Number(transaction.amount || 0), 0)

    return {
      yearTransactions,
      accountRows,
      totalCollected,
      totalBilled,
      totalOutstanding,
      prepaidCredit,
      totalExpenses,
      netCash: totalCollected - totalExpenses,
      paidUpCount,
      followUpCount,
      partialCount,
      unpaidCount,
      collectionRate,
      timeline,
      coverageByMonth,
      paymentMethods,
      topCollectionDates,
      busiestPaymentDay,
      currentMonthCollected,
      preYearPayments,
      futureDatedPayments,
      yearPettyCash,
      yearGrocery,
      effectiveRegistrations,
    }
  }, [grocery, pettyCash, schoolFees, selectedYear, studentFees, transactions])

  const getStudent = (studentId: string) => students.find((student) => student.$id === studentId)
  const getStudentName = (studentId: string) => {
    const student = getStudent(studentId)
    return student ? `${student.firstName} ${student.surname}` : "Unknown student"
  }
  const getClassName = (studentId: string) => {
    const student = getStudent(studentId)
    return classes.find((item) => item.$id === student?.studentClass)?.name || "Unassigned"
  }
  const outstandingAccounts = [...analytics.accountRows]
    .filter((account) => account.balance > 0)
    .sort((left, right) => right.balance - left.balance)

  if (error) {
    return <Card className="border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/30"><CardContent className="p-6 text-red-700 dark:text-red-200">{error}</CardContent></Card>
  }

  return (
    <PinLock onUnlock={() => undefined}>
      <div className="space-y-8 px-1 pb-8">
        <section className="relative overflow-hidden rounded-[32px] border border-slate-700 bg-[linear-gradient(135deg,#0f172a,#064e3b_58%,#0c4a6e)] px-6 py-7 text-white shadow-[0_30px_80px_rgba(15,23,42,0.28)] sm:px-8">
          <div className="absolute right-0 top-0 h-56 w-56 rounded-full bg-cyan-300/10 blur-3xl" />
          <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <p className="mb-3 text-xs font-semibold uppercase tracking-[0.28em] text-emerald-100/70">Protected financial intelligence</p>
              <h1 className="mb-3 pt-0 text-4xl text-white sm:text-5xl">Know what was paid, when, and what needs action.</h1>
              <p className="max-w-xl text-sm text-slate-200 sm:text-base">A practical command centre for collections, fee coverage, payment timing, expenses, and account follow-up.</p>
            </div>
            <div className="rounded-2xl border border-slate-600/70 bg-slate-950/35 p-4 backdrop-blur-sm">
              <label htmlFor="financeYear" className="text-xs uppercase tracking-[0.2em] text-slate-300">Fee year</label>
              <select id="financeYear" value={selectedYear} onChange={(event) => setSelectedYear(Number(event.target.value))} className="mt-2 h-11 min-w-44 rounded-xl border border-slate-600 bg-slate-900 px-4 font-semibold text-white outline-none focus:ring-2 focus:ring-emerald-400">
                {availableYears.map((year) => <option key={year} value={year}>{year}</option>)}
              </select>
            </div>
          </div>
        </section>

        <section>
          <SectionHeading eyebrow="Financial pulse" title={`${selectedYear} performance`} />
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
            <MetricCard icon={CircleDollarSign} label="Collected" value={currencyFormatter.format(analytics.totalCollected)} detail={`${analytics.yearTransactions.length} payment records`} tone="emerald" loading={isLoading} />
            <MetricCard icon={ReceiptText} label="Accrued Billing" value={currencyFormatter.format(analytics.totalBilled)} detail="Registration plus fees due to date" tone="blue" loading={isLoading} />
            <MetricCard icon={Clock3} label="Outstanding" value={currencyFormatter.format(analytics.totalOutstanding)} detail={`${analytics.followUpCount} accounts need follow-up`} tone="amber" loading={isLoading} />
            <MetricCard icon={WalletCards} label="Prepaid Credit" value={currencyFormatter.format(analytics.prepaidCredit)} detail="Payments ahead of accrued fees" tone="purple" loading={isLoading} />
            <MetricCard icon={TrendingDown} label="Expenses" value={currencyFormatter.format(analytics.totalExpenses)} detail="Grocery and petty cash" tone="rose" loading={isLoading} />
            <MetricCard icon={Landmark} label="Net Cash" value={currencyFormatter.format(analytics.netCash)} detail="Collections less recorded expenses" tone="slate" loading={isLoading} />
          </div>
        </section>

        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          <PulseCard icon={Activity} title="Collection Rate" value={`${analytics.collectionRate.toFixed(1)}%`} detail={`${analytics.paidUpCount} paid/current accounts`} progress={analytics.collectionRate} />
          <PulseCard icon={CalendarDays} title="This Month" value={currencyFormatter.format(analytics.currentMonthCollected)} detail="Payments dated in the current month" />
          <PulseCard icon={TrendingUp} title="Pre-year Payments" value={currencyFormatter.format(analytics.preYearPayments)} detail={`Collected before ${selectedYear} for ${selectedYear}`} />
          <PulseCard icon={CreditCard} title="Future-dated Payments" value={currencyFormatter.format(analytics.futureDatedPayments)} detail="Counted immediately as instructed" />
        </div>

        <div className="grid gap-6 xl:grid-cols-5">
          <Card className="overflow-hidden xl:col-span-3">
            <CardHeader className="border-b border-stone-200/80 bg-emerald-50/70 dark:border-slate-700 dark:bg-emerald-950/20"><CardTitle>Collection Timeline</CardTitle><p className="text-sm text-stone-500 dark:text-slate-400">Actual payment dates, including pre-year and future-dated records.</p></CardHeader>
            <CardContent className="pt-6">
              {isLoading ? <ChartSkeleton /> : <ResponsiveContainer width="100%" height={340} className="dashboard-chart">
                <AreaChart data={analytics.timeline}>
                  <defs><linearGradient id="receivedArea" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#0f766e" stopOpacity={0.45} /><stop offset="95%" stopColor="#0f766e" stopOpacity={0.04} /></linearGradient><linearGradient id="futureArea" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#3b82f6" stopOpacity={0.35} /><stop offset="95%" stopColor="#3b82f6" stopOpacity={0.03} /></linearGradient></defs>
                  <CartesianGrid strokeDasharray="4 8" vertical={false} />
                  <XAxis dataKey="name" tickLine={false} axisLine={false} />
                  <YAxis tickFormatter={(value) => compactCurrencyFormatter.format(value)} tickLine={false} axisLine={false} width={78} />
                  <Tooltip formatter={(value: number, name: string) => [currencyFormatter.format(value), name === "received" ? "Received" : "Future-dated"]} />
                  <Legend />
                  <Area type="monotone" dataKey="received" name="Received" stroke="#0f766e" fill="url(#receivedArea)" strokeWidth={3} />
                  <Area type="monotone" dataKey="futureDated" name="Future-dated" stroke="#3b82f6" fill="url(#futureArea)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>}
            </CardContent>
          </Card>

          <Card className="overflow-hidden xl:col-span-2">
            <CardHeader className="border-b border-stone-200/80 bg-amber-50/70 dark:border-slate-700 dark:bg-amber-950/20"><CardTitle>Fee Month Coverage</CardTitle><p className="text-sm text-stone-500 dark:text-slate-400">Payments allocated to each school-fee month.</p></CardHeader>
            <CardContent className="pt-6">
              {isLoading ? <ChartSkeleton /> : <ResponsiveContainer width="100%" height={340} className="dashboard-chart">
                <BarChart data={analytics.coverageByMonth}>
                  <CartesianGrid strokeDasharray="4 8" vertical={false} />
                  <XAxis dataKey="name" tickLine={false} axisLine={false} />
                  <YAxis tickFormatter={(value) => compactCurrencyFormatter.format(value)} tickLine={false} axisLine={false} width={72} />
                  <Tooltip formatter={(value: number) => [currencyFormatter.format(value), "Allocated"]} />
                  <Bar dataKey="amount" fill="#f59e0b" radius={[10, 10, 3, 3]} maxBarSize={42} />
                </BarChart>
              </ResponsiveContainer>}
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-6 lg:grid-cols-2 xl:grid-cols-3">
          <Card className="overflow-hidden">
            <CardHeader className="border-b border-stone-200/80 bg-violet-50/70 dark:border-slate-700 dark:bg-violet-950/20"><CardTitle>Payment Methods</CardTitle></CardHeader>
            <CardContent className="pt-6">
              {isLoading ? <ChartSkeleton /> : analytics.paymentMethods.length > 0 ? <ResponsiveContainer width="100%" height={280}>
                <PieChart><Pie data={analytics.paymentMethods} dataKey="value" nameKey="name" innerRadius={55} outerRadius={86} paddingAngle={3} stroke="transparent">{analytics.paymentMethods.map((method, index) => <Cell key={method.name} fill={methodColors[index % methodColors.length]} />)}</Pie><Tooltip formatter={(value: number) => currencyFormatter.format(value)} /><Legend /></PieChart>
              </ResponsiveContainer> : <EmptyState message="No payment methods recorded for this year." />}
            </CardContent>
          </Card>

          <Card className="overflow-hidden">
            <CardHeader className="border-b border-stone-200/80 bg-sky-50/70 dark:border-slate-700 dark:bg-sky-950/20"><CardTitle>Account Status</CardTitle></CardHeader>
            <CardContent className="pt-6">
              {isLoading ? <ChartSkeleton /> : <ResponsiveContainer width="100%" height={280}>
                <PieChart><Pie data={[{ name: "Paid / current", value: analytics.paidUpCount }, { name: "Part-paid", value: analytics.partialCount }, { name: "No payment yet", value: analytics.unpaidCount }]} dataKey="value" nameKey="name" innerRadius={55} outerRadius={86} paddingAngle={3} stroke="transparent">{statusColors.map((color) => <Cell key={color} fill={color} />)}</Pie><Tooltip formatter={(value: number) => [`${value} accounts`, "Count"]} /><Legend /></PieChart>
              </ResponsiveContainer>}
            </CardContent>
          </Card>

          <Card className="overflow-hidden lg:col-span-2 xl:col-span-1">
            <CardHeader className="border-b border-stone-200/80 bg-rose-50/70 dark:border-slate-700 dark:bg-rose-950/20"><CardTitle>Highest Collection Dates</CardTitle><p className="text-sm text-stone-500 dark:text-slate-400">Dates receiving the most recorded income.</p></CardHeader>
            <CardContent className="p-0">
              <Table><TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Payments</TableHead><TableHead className="text-right">Collected</TableHead></TableRow></TableHeader><TableBody>
                {isLoading ? <TableLoadingRows columns={3} /> : analytics.topCollectionDates.map((item) => <TableRow key={item.date}><TableCell>{new Date(`${item.date}T00:00:00`).toLocaleDateString("en-ZA", { day: "2-digit", month: "short", year: "numeric" })}</TableCell><TableCell>{item.payments}</TableCell><TableCell className="text-right font-semibold">{currencyFormatter.format(item.amount)}</TableCell></TableRow>)}
              </TableBody></Table>
              <div className="m-4 rounded-2xl border border-rose-200/70 bg-rose-50/60 p-4 text-sm dark:border-rose-900/50 dark:bg-rose-950/20">Most common payment day: <span className="font-semibold">{analytics.busiestPaymentDay ? `${analytics.busiestPaymentDay[0]}${ordinalSuffix(analytics.busiestPaymentDay[0])} of the month (${analytics.busiestPaymentDay[1]} payments)` : "Not enough data"}</span></div>
            </CardContent>
          </Card>
        </div>

        <Card className="overflow-hidden">
          <CardHeader className="border-b border-stone-200/80 bg-orange-50/70 dark:border-slate-700 dark:bg-orange-950/20">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><CardTitle>Accounts Requiring Follow-up</CardTitle><p className="mt-1 text-sm text-stone-500 dark:text-slate-400">Prioritised from highest accrued balance.</p></div><Link href="/school-fees" className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-700 dark:text-emerald-300">Open school fees <ArrowRight className="h-4 w-4" /></Link></div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="max-h-[460px] overflow-auto"><Table><TableHeader className="sticky top-0 bg-orange-50/95 dark:bg-slate-900/95"><TableRow><TableHead>Student</TableHead><TableHead>Class</TableHead><TableHead className="text-right">Billed to Date</TableHead><TableHead className="text-right">Paid</TableHead><TableHead className="text-right">Outstanding</TableHead><TableHead /></TableRow></TableHeader><TableBody>
              {isLoading ? <TableLoadingRows columns={6} /> : outstandingAccounts.length > 0 ? outstandingAccounts.map((account) => <TableRow key={account.studentId} className="hover:bg-orange-50/60 dark:hover:bg-orange-950/20"><TableCell className="font-semibold">{getStudentName(account.studentId)}</TableCell><TableCell>{getClassName(account.studentId)}</TableCell><TableCell className="text-right">{currencyFormatter.format(account.billed)}</TableCell><TableCell className="text-right text-emerald-700 dark:text-emerald-300">{currencyFormatter.format(account.paid)}</TableCell><TableCell className="text-right font-bold text-orange-700 dark:text-orange-300">{currencyFormatter.format(account.balance)}</TableCell><TableCell className="text-right"><Button variant="ghost" size="sm" asChild><Link href={`/school-fees/${account.studentId}`}>View <ArrowRight className="ml-2 h-4 w-4" /></Link></Button></TableCell></TableRow>) : <TableRow><TableCell colSpan={6} className="py-12 text-center text-emerald-700 dark:text-emerald-300"><CheckCircle2 className="mx-auto mb-2 h-7 w-7" />No accounts currently require follow-up.</TableCell></TableRow>}
            </TableBody></Table></div>
          </CardContent>
        </Card>

        <div className="grid gap-6 xl:grid-cols-3">
          <Card className="overflow-hidden xl:col-span-2">
            <CardHeader className="border-b border-stone-200/80 bg-emerald-50/70 dark:border-slate-700 dark:bg-emerald-950/20"><CardTitle>Recent Payment Records</CardTitle></CardHeader>
            <CardContent className="p-0"><div className="max-h-[430px] overflow-auto"><Table><TableHeader className="sticky top-0 bg-emerald-50/95 dark:bg-slate-900/95"><TableRow><TableHead>Student</TableHead><TableHead>Type</TableHead><TableHead>Fee Period</TableHead><TableHead>Date</TableHead><TableHead className="text-right">Amount</TableHead></TableRow></TableHeader><TableBody>
              {isLoading ? <TableLoadingRows columns={5} /> : [...analytics.yearTransactions].sort((left, right) => new Date(right.paymentDate).getTime() - new Date(left.paymentDate).getTime()).slice(0, 20).map((transaction) => <TableRow key={transaction.$id} className="hover:bg-emerald-50/60 dark:hover:bg-emerald-950/20"><TableCell className="font-medium">{getStudentName(transaction.studentId)}</TableCell><TableCell className="capitalize">{transaction.feeType.replace(/-/g, " ")}</TableCell><TableCell>{transaction.importPeriod === "REGISTRATION" ? "Registration" : transaction.importPeriod ? SCHOOL_MONTHS[Number(transaction.importPeriod) - 1] || transaction.importPeriod : "General"}</TableCell><TableCell>{new Date(transaction.paymentDate).toLocaleDateString("en-ZA")}</TableCell><TableCell className="text-right font-semibold">{currencyFormatter.format(transaction.amount)}</TableCell></TableRow>)}
            </TableBody></Table></div></CardContent>
          </Card>

          <Card className="overflow-hidden">
            <CardHeader className="border-b border-stone-200/80 bg-slate-50/80 dark:border-slate-700 dark:bg-slate-800/50"><CardTitle>Expense Control</CardTitle></CardHeader>
            <CardContent className="p-4">
              <Tabs defaultValue="summary"><TabsList className="grid w-full grid-cols-3"><TabsTrigger value="summary">Summary</TabsTrigger><TabsTrigger value="petty">Petty Cash</TabsTrigger><TabsTrigger value="grocery">Grocery</TabsTrigger></TabsList>
                <div className="my-4 flex gap-2"><Dialog><DialogTrigger asChild><Button size="sm" variant="outline" className="flex-1"><PiggyBank className="mr-2 h-4 w-4" />Petty Cash</Button></DialogTrigger><DialogContent><PettyCash onSuccess={fetchData} /></DialogContent></Dialog><Dialog><DialogTrigger asChild><Button size="sm" variant="outline" className="flex-1"><ShoppingCart className="mr-2 h-4 w-4" />Grocery</Button></DialogTrigger><DialogContent><Grocery onSuccess={fetchData} /></DialogContent></Dialog></div>
                <TabsContent value="summary" className="space-y-3"><ExpenseSummary label="Grocery" value={analytics.yearGrocery.reduce((sum, item) => sum + Number(item.totalPaid || 0), 0)} icon={ShoppingCart} /><ExpenseSummary label="Petty Cash" value={analytics.yearPettyCash.reduce((sum, item) => sum + Number(item.price || 0), 0)} icon={PiggyBank} /></TabsContent>
                <TabsContent value="petty"><ExpenseList items={analytics.yearPettyCash.map((item) => ({ id: item.$id, date: item.date, label: item.itemName, value: item.price }))} /></TabsContent>
                <TabsContent value="grocery"><ExpenseList items={analytics.yearGrocery.map((item) => ({ id: item.$id, date: item.date, label: item.summery, value: item.totalPaid }))} /></TabsContent>
              </Tabs>
            </CardContent>
          </Card>
        </div>
      </div>
    </PinLock>
  )
}

const metricTones = {
  emerald: "from-emerald-500 to-teal-400",
  blue: "from-blue-500 to-cyan-400",
  amber: "from-amber-500 to-orange-400",
  purple: "from-violet-500 to-fuchsia-400",
  rose: "from-rose-500 to-pink-400",
  slate: "from-slate-700 to-slate-500",
}

function SectionHeading({ eyebrow, title }: { eyebrow: string; title: string }) {
  return <div className="mb-4"><p className="text-xs font-semibold uppercase tracking-[0.24em] text-emerald-700/70 dark:text-emerald-300/70">{eyebrow}</p><h2 className="mt-1 text-2xl font-semibold">{title}</h2></div>
}

function MetricCard({ icon: Icon, label, value, detail, tone, loading }: { icon: React.ComponentType<{ className?: string }>; label: string; value: string; detail: string; tone: keyof typeof metricTones; loading: boolean }) {
  return <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}><Card className="h-full"><CardContent className="p-5"><span className={`inline-flex rounded-2xl bg-gradient-to-br ${metricTones[tone]} p-3 text-white shadow-lg`}><Icon className="h-5 w-5" /></span><p className="mt-4 text-sm font-semibold text-stone-500 dark:text-slate-400">{label}</p>{loading ? <Skeleton className="mt-2 h-8 w-32" /> : <p className="mt-1 text-2xl font-bold">{value}</p>}<p className="mt-2 text-xs leading-5 text-stone-500 dark:text-slate-400">{detail}</p></CardContent></Card></motion.div>
}

function PulseCard({ icon: Icon, title, value, detail, progress }: { icon: React.ComponentType<{ className?: string }>; title: string; value: string; detail: string; progress?: number }) {
  return <Card><CardContent className="p-5"><div className="flex items-start justify-between gap-4"><div><p className="text-sm font-semibold text-stone-500 dark:text-slate-400">{title}</p><p className="mt-1 text-2xl font-bold">{value}</p></div><span className="rounded-xl bg-emerald-100 p-2 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-200"><Icon className="h-5 w-5" /></span></div>{progress !== undefined && <div className="mt-4 h-2 rounded-full bg-stone-100 dark:bg-slate-800"><div className="h-2 rounded-full bg-gradient-to-r from-emerald-500 to-cyan-400" style={{ width: `${Math.min(100, Math.max(0, progress))}%` }} /></div>}<p className="mt-3 text-xs text-stone-500 dark:text-slate-400">{detail}</p></CardContent></Card>
}

function ExpenseSummary({ label, value, icon: Icon }: { label: string; value: number; icon: React.ComponentType<{ className?: string }> }) {
  return <div className="flex items-center justify-between rounded-2xl border border-stone-200/80 bg-stone-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/45"><div className="flex items-center gap-3"><span className="rounded-xl bg-slate-200 p-2 dark:bg-slate-700"><Icon className="h-4 w-4" /></span><span className="font-medium">{label}</span></div><span className="font-bold">{currencyFormatter.format(value)}</span></div>
}

function ExpenseList({ items }: { items: Array<{ id: string; date: string; label: string; value: number }> }) {
  return <div className="max-h-[280px] space-y-2 overflow-auto">{items.length > 0 ? items.map((item) => <div key={item.id} className="rounded-xl border border-stone-200/80 p-3 dark:border-slate-700"><div className="flex justify-between gap-3"><p className="truncate text-sm font-medium">{item.label}</p><p className="text-sm font-bold">{currencyFormatter.format(item.value)}</p></div><p className="mt-1 text-xs text-stone-500 dark:text-slate-400">{new Date(item.date).toLocaleDateString("en-ZA")}</p></div>) : <EmptyState message="No expenses recorded for this year." />}</div>
}

function ChartSkeleton() {
  return <div className="flex h-[300px] items-end gap-4 px-4 pb-4 pt-10">{[44, 70, 52, 88, 64, 76].map((height, index) => <Skeleton key={index} className="flex-1" style={{ height: `${height}%` }} />)}</div>
}

function TableLoadingRows({ columns }: { columns: number }) {
  return <>{[0, 1, 2, 3].map((row) => <TableRow key={row}>{Array.from({ length: columns }, (_, column) => <TableCell key={column}><Skeleton className="h-5 w-full" /></TableCell>)}</TableRow>)}</>
}

function EmptyState({ message }: { message: string }) {
  return <div className="rounded-2xl border border-dashed border-stone-300 px-4 py-10 text-center text-sm text-stone-500 dark:border-slate-700 dark:text-slate-400">{message}</div>
}

function ordinalSuffix(day: number) {
  if (day % 100 >= 11 && day % 100 <= 13) return "th"
  return day % 10 === 1 ? "st" : day % 10 === 2 ? "nd" : day % 10 === 3 ? "rd" : "th"
}
