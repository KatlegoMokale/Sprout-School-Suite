import { calculateRegistrationBudget, normalizeExemptedMonths } from "@/lib/fee-calculations"
import connectToDatabase from "@/lib/mongodb"
import FeeTransaction from "@/lib/models/fee-transaction.model"
import SchoolFees from "@/lib/models/school-fees.model"
import StudentFees from "@/lib/models/student-fees.model"
import Student from "@/lib/models/student.model"
import { NextResponse } from "next/server"

export async function PATCH(request: Request) {
  try {
    await connectToDatabase()
    const body = await request.json()
    const studentId = typeof body.studentId === "string" ? body.studentId : ""
    const registrationYear = Number(body.registrationYear)
    const competitionWinner = Boolean(body.competitionWinner)
    const fullExemption = Boolean(body.fullExemption)
    const exemptedMonths = normalizeExemptedMonths(
      Array.isArray(body.exemptedMonths) ? body.exemptedMonths : []
    )
    const hasImportedSpecialCase = competitionWinner || fullExemption || exemptedMonths.length > 0

    if (!studentId || !Number.isInteger(registrationYear)) {
      return NextResponse.json(
        { message: "Student and registration year are required." },
        { status: 400 }
      )
    }

    const registrations = await StudentFees.find({ studentId, registrationYear })
    if (registrations.length === 0) {
      if (!hasImportedSpecialCase) {
        return NextResponse.json({
          message: "No imported special fee rules needed synchronization.",
          updatedRegistrations: 0,
        })
      }
      return NextResponse.json(
        { message: `No ${registrationYear} registration was found for this student.` },
        { status: 404 }
      )
    }

    const planIds = Array.from(new Set(registrations.map((item) => item.schoolFeesRegId)))
    const plans = await SchoolFees.find({ _id: { $in: planIds } }).lean()
    const planById = new Map(plans.map((plan) => [plan._id.toString(), plan]))
    const payments = await FeeTransaction.find({
      studentId,
      paymentMethod: { $not: /^Competition Credit/i },
    }).lean()
    const totalPaid = payments.reduce((sum, payment) => sum + Math.max(0, Number(payment.amount || 0)), 0)
    const updatedBalances: number[] = []
    let updatedRegistrations = 0

    for (const registration of registrations) {
      if (!hasImportedSpecialCase && registration.specialCaseSource !== "sfees-workbook") {
        updatedBalances.push(Number(registration.balance || 0))
        continue
      }
      const previousPaid = Math.max(
        Number(registration.paidAmount || 0),
        Math.max(0, Number(registration.totalFees || 0) - Number(registration.balance || 0))
      )
      const calculation = calculateRegistrationBudget(
        {
          ...registration.toObject(),
          competitionWinner,
          fullExemption,
          exemptedMonths,
        },
        planById.get(registration.schoolFeesRegId)
      )
      const effectivePaid = Math.max(previousPaid, Math.min(totalPaid, calculation.totalFees))
      const balance = Math.max(0, calculation.totalFees - effectivePaid)
      const specialCaseLabel = competitionWinner
        ? "Competition winner"
        : fullExemption
        ? "Full-year school-fee exemption"
        : exemptedMonths.length > 0
        ? `Exempted months: ${exemptedMonths.join(", ")}`
        : "No fee exemption"

      registration.set({
        competitionWinner,
        competitionTitle: competitionWinner
          ? String(body.competitionTitle || "SFees workbook competition").trim()
          : "",
        specialCaseSource: hasImportedSpecialCase ? "sfees-workbook" : undefined,
        fullExemption,
        exemptedMonths,
        totalFees: calculation.totalFees,
        paidAmount: Math.min(effectivePaid, calculation.totalFees),
        balance,
        registrationNotes: String(body.registrationNotes || specialCaseLabel).trim(),
      })
      await registration.save()
      updatedRegistrations += 1
      updatedBalances.push(balance)
    }

    const studentBalance = updatedBalances.length > 0 ? Math.max(...updatedBalances) : 0
    await Student.findByIdAndUpdate(studentId, { balance: studentBalance })
    await FeeTransaction.deleteMany({
      studentId,
      paymentMethod: /^Competition Credit/i,
    })

    return NextResponse.json({
      message: "Special fee rules applied successfully.",
      updatedRegistrations,
      balance: studentBalance,
    })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to apply special fee rules"
    return NextResponse.json({ message }, { status: 500 })
  }
}
