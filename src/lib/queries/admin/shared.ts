import "server-only";
import type mongoose from "mongoose";

export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export interface PopulatedAdminMonitorProject {
  _id: mongoose.Types.ObjectId;
  name: string;
  slug: string;
  isActive: boolean;
  userId?: mongoose.Types.ObjectId | null;
}

export function isPopulatedAdminMonitorProject(
  value: unknown,
): value is PopulatedAdminMonitorProject {
  return (
    typeof value === "object" &&
    value !== null &&
    "_id" in value &&
    "name" in value &&
    typeof (value as { name: unknown }).name === "string" &&
    "slug" in value &&
    typeof (value as { slug: unknown }).slug === "string"
  );
}

export interface PopulatedProjectOwnerDoc {
  _id: mongoose.Types.ObjectId;
  name: string;
  email: string;
  role: "admin" | "client";
  isActive: boolean;
}

export function isPopulatedProjectOwnerDoc(
  value: unknown,
): value is PopulatedProjectOwnerDoc {
  return (
    typeof value === "object" &&
    value !== null &&
    "_id" in value &&
    "name" in value &&
    typeof (value as { name: unknown }).name === "string" &&
    "email" in value &&
    typeof (value as { email: unknown }).email === "string"
  );
}
