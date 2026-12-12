import "server-only";
import mongoose, { Model, Schema } from "mongoose";

export interface AuthRateLimitLook {
  key: string;
  count: number;
  expiresAt: Date;
}

const AuthRateLimitSchema = new Schema<AuthRateLimitLook>(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      maxlength: 256,
    },
    count: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
  },
  {
    timestamps: false,
    versionKey: false,
  },
);

AuthRateLimitSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const AuthRateLimit: Model<AuthRateLimitLook> =
  mongoose.models.AuthRateLimit ||
  mongoose.model<AuthRateLimitLook>("AuthRateLimit", AuthRateLimitSchema);

export default AuthRateLimit;
