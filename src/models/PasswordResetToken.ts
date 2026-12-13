import "server-only";
import mongoose, { Model, Schema, Types } from "mongoose";

export interface PasswordResetTokenLook {
  userId: Types.ObjectId;
  tokenHash: string;
  expiresAt: Date;
  usedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const PasswordResetTokenSchema = new Schema<PasswordResetTokenLook>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    tokenHash: {
      type: String,
      required: true,
      unique: true,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
    usedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

PasswordResetTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
PasswordResetTokenSchema.index({ userId: 1, usedAt: 1 });

const PasswordResetToken: Model<PasswordResetTokenLook> =
  mongoose.models.PasswordResetToken ||
  mongoose.model<PasswordResetTokenLook>(
    "PasswordResetToken",
    PasswordResetTokenSchema,
  );

export default PasswordResetToken;
