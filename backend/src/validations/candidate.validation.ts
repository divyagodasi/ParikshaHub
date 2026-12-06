import { z } from "zod";

export const candidateRegistrationSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(3, "Name must contain at least 3 characters"),

  email: z
    .string()
    .trim()
    .email("Please enter a valid email"),

  phone: z
    .string()
    .regex(/^[0-9]{10}$/, "Phone must contain exactly 10 digits"),

  dateOfBirth: z
    .string()
    .refine(
      (date) => !isNaN(Date.parse(date)),
      "Please enter a valid date"
    ),

  district: z
    .string()
    .trim()
    .min(2, "District must contain at least 2 characters")
    .optional(),

  requiresAccessibility: z
    .boolean()
    .optional()
});

export type CandidateRegistrationInput = z.infer<
  typeof candidateRegistrationSchema
>;