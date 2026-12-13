import "server-only";
import mongoose, { Model, Schema, Types } from "mongoose";

export interface projectlook {
  userId?: Types.ObjectId | null;
  name: string;
  description?: string;
  slug: string;
  isActive: boolean;
  publicStatusEnabled: boolean;
  publicStatusNoIndex: boolean;
  createdAt: Date;
  updatedAt: Date;
}
const ProjectSchema = new Schema<projectlook>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    name: {
      type: String,
      required: [true, "Project name is required"],
      trim: true,
      minlength: [2, "project name must be at least 2 charecteor"],
      maxlength: [100, "project name maximum contain only 100 charecteor"],
    },
    description: {
      type: String,
      trim: true,
      maxLength: [500, "description conatin maximum 500 charector"],
      default: "",
    },
    slug: {
      type: String,
      required: [true, "Project slug required"],
      trim: true,
      lowercase: true,
      unique: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    publicStatusEnabled: {
      type: Boolean,
      default: false,
    },
    publicStatusNoIndex: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

ProjectSchema.index({ userId: 1, createdAt: -1 });
ProjectSchema.index({ createdAt: -1 });
ProjectSchema.index({ isActive: 1, createdAt: -1 });
ProjectSchema.index({ slug: 1, isActive: 1, publicStatusEnabled: 1 });

const Project: Model<projectlook> =
  mongoose.models.Project ||
  mongoose.model<projectlook>("Project", ProjectSchema);

export default Project;
