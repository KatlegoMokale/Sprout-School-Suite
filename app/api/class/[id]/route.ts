import connectToDatabase from "@/lib/mongodb";
import Class from "@/lib/models/class.model";
import Staff from "@/lib/models/staff.model";
import Student from "@/lib/models/student.model";
import { classFormSchema } from "@/lib/utils";
import { NextResponse } from "next/server";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await connectToDatabase();
    const { id } = await params;
    const classDoc = await Class.findById(id).lean();

    if (!classDoc) {
      return NextResponse.json(
        { message: "Class not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(classDoc, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      { message: "Error fetching class" },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await connectToDatabase();
    const { id } = await params;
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

    const classDoc = await Class.findByIdAndUpdate(id, {
      ...validation.data,
      teacherName: `${teacher.firstName} ${teacher.surname}`.trim(),
    }, {
      returnDocument: 'after',
      runValidators: true,
    }).lean();

    if (!classDoc) {
      return NextResponse.json(
        { message: "Class not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { message: "Class updated successfully", data: classDoc },
      { status: 200 }
    );
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to update class";
    return NextResponse.json({ message }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await connectToDatabase();
    const { id } = await params;
    const assignedStudents = await Student.countDocuments({ studentClass: id });
    if (assignedStudents > 0) {
      return NextResponse.json(
        {
          message: `This class still has ${assignedStudents} student${assignedStudents === 1 ? "" : "s"}. Reassign them before deleting the class.`,
          assignedStudents,
        },
        { status: 409 }
      );
    }
    const classDoc = await Class.findByIdAndDelete(id);

    if (!classDoc) {
      return NextResponse.json(
        { message: "Class not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { message: "Class deleted successfully" },
      { status: 200 }
    );
  } catch (error) {
    return NextResponse.json(
      { message: "Error deleting class" },
      { status: 500 }
    );
  }
}
