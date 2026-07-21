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
    const registrationId = typeof body.registrationId === "string" ? body.registrationId : ""
    const registrationYear = Number(body.registrationYear)
    const competitionWinner = Boolean(body.competitionWinner)
    const fullExemption = Boolean(body.fullExemption)
    const exemptedMonths = normalizeExemptedMonths(
      Array.isArray(body.exemptedMonths) ? body.exemptedMonths : []
    )
    const discountType = ["none", "percentage", "amount"].includes(body.discountType)
      ? body.discountType as "none" | "percentage" | "amount"
      : "none"
    const discountValue = Math.max(0, Number(body.discountValue || 0))
    const startDate = typeof body.startDate === "string" ? body.startDate : ""
    const endDate = typeof body.endDate === "string" ? body.endDate : ""
    const isManualUpdate = Boolean(registrationId)
    const hasSpecialCase =
      competitionWinner ||
      fullExemption ||
      exemptedMonths.length > 0 ||
      (discountType !== "none" && discountValue > 0)

    if (!studentId || !Number.isInteger(registrationYear)) {
      return NextResponse.json(
        { message: "Student and registration year are required." },
        { status: 400 }
      )
    }

    if (isManualUpdate) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
        return NextResponse.json(
          { message: "Valid start and end dates are required." },
          { status: 400 }
        )
      }
      if (new Date(startDate) > new Date(endDate)) {
        return NextResponse.json(
          { message: "The start date cannot be after the end date." },
          { status: 400 }
        )
      }
      if (Number(startDate.slice(0, 4)) !== registrationYear || Number(endDate.slice(0, 4)) !== registrationYear) {
        return NextResponse.json(
          { message: `The billing period must fall within the ${registrationYear} registration year.` },
          { status: 400 }
        )
      }
      if (discountType === "percentage" && discountValue > 100) {
        return NextResponse.json(
          { message: "A percentage discount cannot exceed 100%." },
          { status: 400 }
        )
      }
    }

    const registrations = await StudentFees.find(
      registrationId ? { _id: registrationId, studentId, registrationYear } : { studentId, registrationYear }
    )
    if (registrations.length === 0) {
      if (!hasSpecialCase && !isManualUpdate) {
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
      if (!hasSpecialCase && !isManualUpdate && registration.specialCaseSource !== "sfees-workbook") {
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
          ...(isManualUpdate && { startDate, endDate, discountType, discountValue }),
          competitionWinner,
          fullExemption,
          exemptedMonths,
        },
        planById.get(registration.schoolFeesRegId)
      )
      const effectivePaid = isManualUpdate
        ? Math.min(previousPaid, calculation.totalFees)
        : Math.max(previousPaid, Math.min(totalPaid, calculation.totalFees))
      const balance = Math.max(0, calculation.totalFees - effectivePaid)
      const specialCaseLabel = competitionWinner
        ? "Competition winner"
        : fullExemption
        ? "Full-year school-fee exemption"
        : exemptedMonths.length > 0
        ? `Exempted months: ${exemptedMonths.join(", ")}`
        : "No fee exemption"

      registration.set({
        ...(isManualUpdate && { startDate, endDate, discountType, discountValue }),
        competitionWinner,
        competitionTitle: competitionWinner
          ? String(body.competitionTitle || "SFees workbook competition").trim()
          : "",
        specialCaseSource: hasSpecialCase ? (isManualUpdate ? "manual" : "sfees-workbook") : undefined,
        fullExemption,
        exemptedMonths,
        totalFees: calculation.totalFees,
        paidAmount: Math.min(effectivePaid, calculation.totalFees),
        balance,
        registrationNotes: String(body.registrationNotes ?? specialCaseLabel).trim(),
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
      message: isManualUpdate ? "Fee settings updated successfully." : "Special fee rules applied successfully.",
      updatedRegistrations,
      balance: studentBalance,
      data: registrations.map((registration) => ({
        ...registration.toObject(),
        $id: registration._id.toString(),
      })),
    })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to apply special fee rules"
    return NextResponse.json({ message }, { status: 500 })
  }
}
