import "server-only";
import mongoose, { Model, Schema } from "mongoose";

export type UserRole = "admin" | "client";

export interface UserLook {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  isActive: boolean;
  tokenVersion: number;
  lastLoginAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<UserLook>(
  {
    name: {
      type: String,
      required: [true, "Full name is required"],
      trim: true,
      minlength: [2, "Name must be at least 2 characters"],
      maxlength: [80, "Name cannot exceed 80 characters"],
    },
    email: {
      type: String,
      required: [true, "Email address is required"],
      trim: true,
      lowercase: true,
      unique: true,
      maxlength: [254, "Email cannot exceed 254 characters"],
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Please provide a valid email"],
    },
    passwordHash: {
      type: String,
      required: [true, "Password hash is required"],
      select: false,
    },
    role: {
      type: String,
      enum: {
        values: ["admin", "client"],
        message: "Role must be admin or client",
      },
      default: "client",
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    tokenVersion: {
      type: Number,
      default: 0,
      min: [0, "Token version cannot be negative"],
      validate: {
        validator: Number.isInteger,
        message: "Token version must be an integer",
      },
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

UserSchema.index({ role: 1, isActive: 1, createdAt: -1 });
UserSchema.index({ createdAt: -1 });
UserSchema.index({ isActive: 1, createdAt: -1 });

const User: Model<UserLook> =
  mongoose.models.User || mongoose.model<UserLook>("User", UserSchema);

export default User;
