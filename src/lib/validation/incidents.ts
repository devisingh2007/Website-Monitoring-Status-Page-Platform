import { z } from "zod";
import { OBJECT_ID_HEX_REGEX } from "@/lib/constants";

export const incidentStatusSchema = z.enum([
  "investigating",
  "identified",
  "monitoring",
  "resolved",
]);

export const incidentSeveritySchema = z.enum(["minor", "major", "critical"]);

export const incidentTitleSchema = z
  .string()
  .trim()
  .min(3, "Incident title must be between 3 and 150 characters.")
  .max(150, "Incident title must be between 3 and 150 characters.");

export const incidentDescriptionSchema = z
  .string()
  .trim()
  .min(3, "Description must be between 3 and 1000 characters.")
  .max(1000, "Description must be between 3 and 1000 characters.");

export const createIncidentSchema = z.object({
  monitorId: z.string().regex(OBJECT_ID_HEX_REGEX, "Invalid monitor ID"),
  title: incidentTitleSchema,
  description: incidentDescriptionSchema,
  severity: incidentSeveritySchema,
  status: incidentStatusSchema.default("investigating"),
});

export const updateIncidentSchema = z
  .object({
    title: incidentTitleSchema.optional(),
    description: incidentDescriptionSchema.optional(),
    severity: incidentSeveritySchema.optional(),
    status: incidentStatusSchema.optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "No valid fields provided",
  });

export const addIncidentUpdateSchema = z.object({
  message: z
    .string()
    .trim()
    .min(3, "Update message must be at least 3 characters")
    .max(1000, "Update message cannot exceed 1000 characters"),
  status: incidentStatusSchema.nullable().optional(),
});

export type CreateIncidentInput = z.infer<typeof createIncidentSchema>;
export type UpdateIncidentInput = z.infer<typeof updateIncidentSchema>;
export type AddIncidentUpdateInput = z.infer<typeof addIncidentUpdateSchema>;
