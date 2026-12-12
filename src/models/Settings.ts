import "server-only";
import mongoose, { Model, Schema } from "mongoose";

export const SETTINGS_ID = "workspace-settings";

export interface SettingsLook {
  _id: string;
  workspaceName: string;
  timezone: string;
  defaultInterval: number;
  defaultTimeout: number;
  defaultExpectedStatusCodes: number[];
  failureThreshold: number;
  responseTimeThresholdMs: number | null;
  retentionDays: number;
  emailAlertsEnabled: boolean;
  alertEmail: string;
  notifyOnDown: boolean;
  notifyOnRecovery: boolean;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  createdAt: Date;
  updatedAt: Date;
}

const SettingsSchema = new Schema<SettingsLook>(
  {
    _id: {
      type: String,
      default: SETTINGS_ID,
      required: true,
    },
    workspaceName: {
      type: String,
      trim: true,
      minlength: [2, "Workspace name must be at least 2 characters"],
      maxlength: [100, "Workspace name cannot exceed 100 characters"],
      default: "ArgusSiteSentinel",
    },
    timezone: {
      type: String,
      enum: [
        "Asia/Kolkata",
        "UTC",
        "America/New_York",
        "Europe/London",
        "Asia/Singapore",
      ],
      default: "Asia/Kolkata",
    },
    defaultInterval: {
      type: Number,
      enum: {
        values: [300, 600, 900, 1200, 1500, 1800],
        message: "Interval must be 5, 10, 15, 20, 25, or 30 minutes",
      },
      default: 300,
    },
    defaultTimeout: {
      type: Number,
      min: [1000, "Timeout must be at least 1000 ms"],
      max: [30000, "Timeout cannot exceed 30000 ms"],
      default: 10000,
    },
    defaultExpectedStatusCodes: {
      type: [Number],
      default: [200],
      validate: {
        validator: (codes: number[]) =>
          codes.length > 0 &&
          codes.every(
            (code) => Number.isInteger(code) && code >= 200 && code <= 599,
          ),
        message: "Provide valid expected HTTP status codes between 200 and 599",
      },
    },
    failureThreshold: {
      type: Number,
      min: [1, "Failure threshold must be at least 1"],
      max: [10, "Failure threshold cannot exceed 10"],
      validate: {
        validator: Number.isInteger,
        message: "Failure threshold must be an integer",
      },
      default: 3,
    },
    responseTimeThresholdMs: {
      type: Number,
      min: [100, "Response time threshold must be at least 100 ms"],
      max: [30000, "Response time threshold cannot exceed 30000 ms"],
      default: 2000,
    },
    retentionDays: {
      type: Number,
      enum: [7, 14, 30, 60, 90],
      default: 30,
    },
    emailAlertsEnabled: {
      type: Boolean,
      default: false,
    },
    alertEmail: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: [254, "Email address is too long"],
      default: "",
    },
    notifyOnDown: {
      type: Boolean,
      default: true,
    },
    notifyOnRecovery: {
      type: Boolean,
      default: true,
    },
    maintenanceMode: {
      type: Boolean,
      default: false,
    },
    maintenanceMessage: {
      type: String,
      trim: true,
      maxlength: [300, "Maintenance message cannot exceed 300 characters"],
      default: "",
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

const Settings: Model<SettingsLook> =
  mongoose.models.Settings ||
  mongoose.model<SettingsLook>("Settings", SettingsSchema);

export default Settings;
