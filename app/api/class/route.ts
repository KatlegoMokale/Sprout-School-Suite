import connectToDatabase from "@/lib/mongodb";
import Class from "@/lib/models/class.model";
import Staff from "@/lib/models/staff.model";
import { classFormSchema } from "@/lib/utils";
import { NextResponse } from "next/server";

export async function GET() {
  try {
    await connectToDatabase();
    const classes = await Class.find().sort({ createdAt: -1 }).lean();
    const transformedClasses = classes.map((classItem) => ({
      ...classItem,
      $id: classItem._id.toString(),
    }));
    return NextResponse.json(transformedClasses, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      { message: "Error fetching classes" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    await connectToDatabase();
    const body = await request.json();
    const validation = classFormSchema().safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { message: validation.error.issues[0]?.message || "Invalid class details" },
        { status: 400 }
      );
    }

    const teacher = await Staff.findById(validation.data.teacherId).lean();
    if (!teacher) {
      return NextResponse.json(
        { message: "The selected teacher could not be found. Please choose another staff member." },
        { status: 400 }
      );
    }

    const newClass = await Class.create({
      ...validation.data,
      teacherName: `${teacher.firstName} ${teacher.surname}`.trim(),
    });
    const classData = newClass.toObject();
    delete classData.monthlyFee;
    return NextResponse.json(
      { message: "Class created successfully", data: classData },
      { status: 201 }
    );
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to create class";
    return NextResponse.json({ message }, { status: 400 });
  }
}
