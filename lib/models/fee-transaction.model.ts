import mongoose, { Schema, Document, models } from "mongoose";

// ─── Fee Transaction ─────────────────────────────────────────────────
export interface IFeeTransaction extends Document {
  studentId: string;
  amount: number;
  paymentMethod: string;
  paymentDate: string;
  feeType: "registration" | "re-registration" | "school-fees";
  importKey?: string;
  importSource?: string;
  importYear?: number;
  importPeriod?: string;
}

const FeeTransactionSchema = new Schema<IFeeTransaction>(
  {
    studentId: { type: String, required: true, index: true },
    amount: { type: Number, required: true },
    paymentMethod: { type: String, required: true },
    paymentDate: { type: String, required: true },
    feeType: {
      type: String,
      enum: ["registration", "re-registration", "school-fees"],
      required: true,
    },
    importKey: { type: String, index: true, sparse: true },
    importSource: { type: String },
    importYear: { type: Number },
    importPeriod: { type: String },
  },
  { timestamps: true }
);

const FeeTransaction =
  models.FeeTransaction ||
  mongoose.model<IFeeTransaction>("FeeTransaction", FeeTransactionSchema);
export default FeeTransaction;
