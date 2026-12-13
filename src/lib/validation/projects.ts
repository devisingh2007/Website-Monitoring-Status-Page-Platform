import { z } from "zod";

export const PROJECT_SLUG_REGEX = /^[a-z0-9-]+$/;

export function normalizeProjectSlug(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export const projectNameSchema = z
  .string()
  .trim()
  .min(2, "Project name must be between 2 and 100 characters.")
  .max(100, "Project name must be between 2 and 100 characters.");

export const projectSlugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(2, "Project slug must be at least 2 characters.")
  .max(100, "Project slug cannot exceed 100 characters.")
  .regex(
    PROJECT_SLUG_REGEX,
    "Project slug must contain lowercase letters, numbers, or hyphens.",
  );

export const projectDescriptionSchema = z
  .string()
  .trim()
  .max(500, "Description cannot exceed 500 characters.");

export const createProjectSchema = z.object({
  name: projectNameSchema,
  slug: projectSlugSchema,
  description: projectDescriptionSchema.optional().default(""),
  publicStatusEnabled: z.boolean().optional().default(false),
  publicStatusNoIndex: z.boolean().optional().default(true),
});

export const updateProjectSchema = z
  .object({
    name: projectNameSchema.optional(),
    slug: projectSlugSchema.optional(),
    description: projectDescriptionSchema.optional(),
    isActive: z.boolean().optional(),
    publicStatusEnabled: z.boolean().optional(),
    publicStatusNoIndex: z.boolean().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "No valid editable fields provided.",
  });

export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;
