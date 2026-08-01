import { z } from 'zod';

export const cancellationSchema = z.object({
  reason: z.string().trim().min(5, 'Lý do phải có ít nhất 5 ký tự'),
  packageImpact: z.enum(['NONE', 'DEDUCTED', 'REFUNDED']),
});

export const finalAssessmentSchema = z.object({
  weight: z.coerce.number().positive(),
  bodyFat: z.coerce.number().min(0).max(100),
  muscle: z.coerce.number().positive(),
  chest: z.coerce.number().positive(),
  waist: z.coerce.number().positive(),
  hip: z.coerce.number().positive(),
  note: z.string().trim().min(5),
});
