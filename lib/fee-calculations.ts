import { getStudentFeeRegistrationYear } from "@/lib/utils"
import type { IStudentFeesSchema, ISchoolFees } from "@/lib/utils"

export const SCHOOL_MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const

const normalizeMonth = (value: string) => {
  const normalized = value.trim().toLowerCase()
  return SCHOOL_MONTHS.find(
    (month) => month.toLowerCase() === normalized || month.slice(0, 3).toLowerCase() === normalized.slice(0, 3)
  )
}

export const normalizeExemptedMonths = (months: string[]) =>
  Array.from(
    new Set(
      months
        .map(normalizeMonth)
        .filter((month): month is (typeof SCHOOL_MONTHS)[number] => Boolean(month))
    )
  )

export const isRegistrationMonthExempt = (
  registration: Pick<
    IStudentFeesSchema,
    "competitionWinner" | "fullExemption" | "exemptedMonths"
  >,
  date: Date
) => {
  if (registration.competitionWinner || registration.fullExemption) return true
  const month = SCHOOL_MONTHS[date.getMonth()]
  return normalizeExemptedMonths(registration.exemptedMonths || []).includes(month)
}

export const getRegistrationBillingMonths = (
  registration: Pick<IStudentFeesSchema, "startDate" | "endDate">
) => {
  const startYear = Number(String(registration.startDate).slice(0, 4))
  const startMonth = Number(String(registration.startDate).slice(5, 7))
  const endYear = Number(String(registration.endDate).slice(0, 4))
  const endMonth = Number(String(registration.endDate).slice(5, 7))
  if (![startYear, startMonth, endYear, endMonth].every(Number.isInteger)) return []

  const months: string[] = []
  let year = startYear
  let month = startMonth
  while (year < endYear || (year === endYear && month <= endMonth)) {
    months.push(SCHOOL_MONTHS[month - 1])
    month += 1
    if (month > 12) {
      month = 1
      year += 1
    }
  }
  return months
}

export const calculateRegistrationBudget = (
  registration: Pick<
    IStudentFeesSchema,
    | "startDate"
    | "endDate"
    | "fees"
    | "discountType"
    | "discountValue"
    | "fullExemption"
    | "exemptedMonths"
    | "competitionWinner"
  >,
  plan?: Pick<ISchoolFees, "registrationFee" | "monthlyFee">
) => {
  const registrationFee = Math.max(0, Number(plan?.registrationFee || 0))
  const monthlyRate = Math.max(0, Number(registration.fees || plan?.monthlyFee || 0))
  const billingMonths = getRegistrationBillingMonths(registration)
  const exemptedMonths = registration.competitionWinner || registration.fullExemption
    ? billingMonths
    : normalizeExemptedMonths(registration.exemptedMonths || []).filter((month) =>
        billingMonths.includes(month)
      )
  const billableMonthCount = Math.max(0, billingMonths.length - exemptedMonths.length)
  const grossMonthlyFees = monthlyRate * billingMonths.length
  const exemptionAmount = monthlyRate * exemptedMonths.length
  let netMonthlyFees = monthlyRate * billableMonthCount

  if (!registration.competitionWinner && !registration.fullExemption) {
    if (registration.discountType === "percentage") {
      netMonthlyFees -= netMonthlyFees * (Math.max(0, Number(registration.discountValue || 0)) / 100)
    } else if (registration.discountType === "amount") {
      netMonthlyFees -= Math.max(0, Number(registration.discountValue || 0))
    }
  }

  netMonthlyFees = Math.max(0, netMonthlyFees)
  return {
    registrationFee,
    monthlyRate,
    billingMonths,
    exemptedMonths,
    billableMonthCount,
    grossMonthlyFees,
    exemptionAmount,
    netMonthlyFees,
    totalFees: Number((registrationFee + netMonthlyFees).toFixed(2)),
  }
}

export const calculateAccruedRegistrationBudget = (
  registration: Pick<
    IStudentFeesSchema,
    | "startDate"
    | "endDate"
    | "fees"
    | "discountType"
    | "discountValue"
    | "fullExemption"
    | "exemptedMonths"
    | "competitionWinner"
  >,
  plan?: Pick<ISchoolFees, "registrationFee" | "monthlyFee">,
  asOf = new Date()
) => {
  const startDate = new Date(registration.startDate)
  const endDate = new Date(registration.endDate)
  const empty = {
    registrationFee: 0,
    monthlyRate: Math.max(0, Number(registration.fees || plan?.monthlyFee || 0)),
    billingMonths: [] as string[],
    exemptedMonths: [] as string[],
    billableMonthCount: 0,
    grossMonthlyFees: 0,
    exemptionAmount: 0,
    netMonthlyFees: 0,
    totalFees: 0,
  }

  if (
    Number.isNaN(startDate.getTime()) ||
    Number.isNaN(endDate.getTime()) ||
    startDate > asOf
  ) {
    return empty
  }

  const year = asOf.getFullYear()
  const month = String(asOf.getMonth() + 1).padStart(2, "0")
  const day = String(asOf.getDate()).padStart(2, "0")
  const asOfDate = `${year}-${month}-${day}`
  const accruedEndDate = registration.endDate < asOfDate ? registration.endDate : asOfDate

  return calculateRegistrationBudget(
    { ...registration, endDate: accruedEndDate },
    plan
  )
}

export const getEffectiveStudentFeeRegistrations = (registrations: IStudentFeesSchema[]) => {
  const effectiveByStudentYear = new Map<string, IStudentFeesSchema>()

  for (const registration of registrations) {
    const key = `${registration.studentId}:${getStudentFeeRegistrationYear(registration)}`
    const current = effectiveByStudentYear.get(key)
    if (!current) {
      effectiveByStudentYear.set(key, registration)
      continue
    }

    const currentIsSpecial = Boolean(
      current.competitionWinner ||
      current.fullExemption ||
      current.exemptedMonths?.length ||
      (current.discountType && current.discountType !== "none" && current.discountValue)
    )
    const candidateIsSpecial = Boolean(
      registration.competitionWinner ||
      registration.fullExemption ||
      registration.exemptedMonths?.length ||
      (registration.discountType && registration.discountType !== "none" && registration.discountValue)
    )
    if (candidateIsSpecial && !currentIsSpecial) {
      effectiveByStudentYear.set(key, registration)
      continue
    }

    if (candidateIsSpecial === currentIsSpecial) {
      const currentPaid = Math.max(0, Number(current.paidAmount || 0))
      const candidatePaid = Math.max(0, Number(registration.paidAmount || 0))
      const candidateIsMoreCurrent =
        candidatePaid > currentPaid ||
        (candidatePaid === currentPaid && registration.startDate > current.startDate) ||
        (candidatePaid === currentPaid &&
          registration.startDate === current.startDate &&
          String(registration.$id || "") > String(current.$id || ""))

      if (candidateIsMoreCurrent) {
        effectiveByStudentYear.set(key, registration)
      }
    }
  }

  return Array.from(effectiveByStudentYear.values())
}
