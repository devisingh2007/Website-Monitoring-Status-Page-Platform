import { z } from "zod";
import { OBJECT_ID_HEX_REGEX } from "@/lib/constants";

export const createCheckResultSchema = z.object({
  monitorId: z.string().regex(OBJECT_ID_HEX_REGEX, "Invalid monitor ID"),
  status: z.enum(["success", "failure"], {
    error: "Invalid check status",
  }),
  statusCode: z
    .number()
    .int("Invalid HTTP status code")
    .min(100, "Invalid HTTP status code")
    .max(599, "Invalid HTTP status code")
    .nullable()
    .optional(),
  responseTime: z
    .number()
    .finite("Invalid response time")
    .nonnegative("Invalid response time")
    .nullable()
    .optional(),
  errorMessage: z
    .string()
    .trim()
    .max(1000, "Error message cannot exceed 1000 characters")
    .nullable()
    .optional(),
});

export type CreateCheckResultInput = z.infer<typeof createCheckResultSchema>;
