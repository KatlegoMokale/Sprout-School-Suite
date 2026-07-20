import connectToDatabase from "@/lib/mongodb";
import FeeTransaction from "@/lib/models/fee-transaction.model";
import { NextResponse } from "next/server";

export async function GET() {
  try {
    await connectToDatabase();
    const transactions = await FeeTransaction.find()
      .sort({ createdAt: -1 })
      .lean();
    const transformedTransactions = transactions.map(transaction => ({
      ...transaction,
      $id: transaction._id.toString(),
    }));
    return NextResponse.json(transformedTransactions, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      { message: "Error fetching fee transactions" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    await connectToDatabase();
    const body = await request.json();
    const transactionData = {
      studentId: body.studentId,
      amount: Number(body.amount),
      paymentMethod: body.paymentMethod,
      paymentDate: body.paymentDate,
      feeType: body.feeType,
    };
    const importKey = typeof body.importKey === "string" ? body.importKey.trim() : "";
    const importMetadata = importKey
      ? {
          importKey,
          importSource: String(body.importSource || "SFees workbook"),
          importYear: Number(body.importYear),
          importPeriod: String(body.importPeriod || ""),
        }
      : {};

    if (importKey) {
      const keyedTransaction = await FeeTransaction.findOne({ importKey });
      if (keyedTransaction) {
        const wasUpdated =
          keyedTransaction.amount !== transactionData.amount ||
          keyedTransaction.paymentDate !== transactionData.paymentDate ||
          keyedTransaction.paymentMethod !== transactionData.paymentMethod ||
          keyedTransaction.feeType !== transactionData.feeType;

        keyedTransaction.set({ ...transactionData, ...importMetadata });
        await keyedTransaction.save();

        return NextResponse.json(
          {
            message: wasUpdated
              ? "Existing worksheet transaction updated."
              : "Worksheet transaction is already up to date.",
            data: keyedTransaction,
            action: wasUpdated ? "updated" : "unchanged",
          },
          { status: 200 }
        );
      }

      const exactLegacyTransaction = await FeeTransaction.findOne({
        ...transactionData,
        importKey: { $exists: false },
      });
      if (exactLegacyTransaction) {
        exactLegacyTransaction.set(importMetadata);
        await exactLegacyTransaction.save();
        return NextResponse.json(
          {
            message: "Existing transaction linked to its worksheet row.",
            data: exactLegacyTransaction,
            action: "linked",
          },
          { status: 200 }
        );
      }

      const legacyCandidates = await FeeTransaction.find({
        studentId: transactionData.studentId,
        feeType: transactionData.feeType,
        paymentMethod: "SFees workbook import",
        importKey: { $exists: false },
      });
      const importPeriod = String(body.importPeriod || "").toUpperCase();
      const periodMonth = Number(importPeriod);
      const matchingLegacyCandidates = legacyCandidates.filter((candidate) => {
        if (importPeriod === "REGISTRATION") return true;
        if (!Number.isInteger(periodMonth) || periodMonth < 1 || periodMonth > 12) return false;
        return Number(String(candidate.paymentDate).slice(5, 7)) === periodMonth;
      });

      if (matchingLegacyCandidates.length === 1) {
        const legacyTransaction = matchingLegacyCandidates[0];
        legacyTransaction.set({ ...transactionData, ...importMetadata });
        await legacyTransaction.save();
        return NextResponse.json(
          {
            message: "Existing worksheet transaction updated and linked.",
            data: legacyTransaction,
            action: "updated",
          },
          { status: 200 }
        );
      }

      if (matchingLegacyCandidates.length === 0 && legacyCandidates.length === 1) {
        const legacyTransaction = legacyCandidates[0];
        legacyTransaction.set({ ...transactionData, ...importMetadata });
        await legacyTransaction.save();
        return NextResponse.json(
          {
            message: "Existing worksheet transaction updated and linked.",
            data: legacyTransaction,
            action: "updated",
          },
          { status: 200 }
        );
      }

      if (legacyCandidates.length > 0) {
        return NextResponse.json(
          {
            message:
              "Multiple older transactions could match this worksheet row. No transaction was changed; review this student manually.",
          },
          { status: 409 }
        );
      }

      const importedTransaction = await FeeTransaction.create({
        ...transactionData,
        ...importMetadata,
      });
      return NextResponse.json(
        {
          message: "Fee transaction created successfully",
          data: importedTransaction,
          action: "created",
        },
        { status: 201 }
      );
    }

    const duplicate = await FeeTransaction.findOne(transactionData).lean();

    if (duplicate) {
      return NextResponse.json(
        { message: "This transaction has already been imported." },
        { status: 409 }
      );
    }

    const transaction = await FeeTransaction.create(transactionData);
    return NextResponse.json(
      { message: "Fee transaction created successfully", data: transaction },
      { status: 201 }
    );
  } catch (error: unknown) {
    const message =
      error instanceof Error
        ? error.message
        : "Failed to create fee transaction";
    return NextResponse.json({ message }, { status: 500 });
  }
}
