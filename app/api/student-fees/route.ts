import connectToDatabase from "@/lib/mongodb";
import StudentFees from "@/lib/models/student-fees.model";
import SchoolFees from "@/lib/models/school-fees.model";
import { NextResponse } from "next/server";

export async function GET() {
  try {
    await connectToDatabase();
    const fees = await StudentFees.find().sort({ createdAt: -1 }).lean();
    const plans = await SchoolFees.find().select({ _id: 1, year: 1 }).lean();
    const planYearById = new Map(plans.map((plan) => [plan._id.toString(), plan.year]));
    const transformedFees = fees.map(fee => ({
      ...fee,
      $id: fee._id.toString(),
      registrationYear:
        fee.registrationYear ||
        planYearById.get(fee.schoolFeesRegId) ||
        Number(String(fee.endDate || fee.startDate).slice(0, 4)),
    }));
    return NextResponse.json(transformedFees, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      { message: "Error fetching student fees" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    await connectToDatabase();
    const body = await request.json();
    const selectedPlan = await SchoolFees.findById(body.schoolFeesRegId).lean();
    const requestedYear = Number(body.registrationYear);
    const registrationYear = Number.isInteger(requestedYear)
      ? requestedYear
      : selectedPlan?.year || Number(String(body.endDate || body.startDate).slice(0, 4));

    if (!Number.isInteger(registrationYear) || registrationYear < 2000 || registrationYear > 2100) {
      return NextResponse.json(
        { message: "A valid registration year is required." },
        { status: 400 }
      );
    }

    if (!selectedPlan) {
      return NextResponse.json({ message: "The selected fee plan was not found." }, { status: 404 });
    }

    if (selectedPlan.year !== registrationYear) {
      return NextResponse.json(
        { message: `The selected fee plan belongs to ${selectedPlan.year}, not ${registrationYear}.` },
        { status: 400 }
      );
    }

    const planIdsForYear = await SchoolFees.find({ year: registrationYear }).distinct("_id");

    const existingRegistration = await StudentFees.findOne({
      studentId: body.studentId,
      $or: [
        { registrationYear },
        {
          registrationYear: { $exists: false },
          schoolFeesRegId: { $in: planIdsForYear.map((id) => id.toString()) },
        },
      ],
    }).lean();

    if (existingRegistration) {
      return NextResponse.json(
        { message: `Student is already registered for ${registrationYear}.` },
        { status: 409 }
      );
    }

    const fees = await StudentFees.create({ ...body, registrationYear });
    return NextResponse.json(
      { message: "Student fees created successfully", data: fees },
      { status: 201 }
    );
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to create student fees";
    return NextResponse.json({ message }, { status: 500 });
  }
}
