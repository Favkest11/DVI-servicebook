import { z } from 'zod';
import { SEVERITIES } from './constants';

export const normalizePlate = (s: string) => s.toUpperCase().replace(/[\s-]/g, '');
export const normalizePhone = (s: string) => {
  const digits = s.replace(/\D/g, '');
  // North American numbers -> +1XXXXXXXXXX
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith('1')) return `+${digits}`;
  return s.trim().startsWith('+') ? `+${digits}` : digits;
};

const optionalEmail = z
  .union([z.literal(''), z.string().trim().email('Invalid email address')])
  .optional()
  .nullable()
  .transform((v) => (v ? v.toLowerCase() : null));

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email'),
  password: z.string().min(1, 'Enter your password').max(200),
});

export const clientSchema = z.object({
  name: z.string().trim().min(1, 'Customer name is required').max(120),
  phone: z
    .string()
    .trim()
    .min(5, 'Customer phone is required')
    .max(30)
    .transform(normalizePhone)
    .refine((v) => v.replace(/\D/g, '').length >= 5, 'Invalid phone number'),
  email: optionalEmail,
});

export const vehicleSchema = z.object({
  make: z.string().trim().min(1, 'Make is required').max(60),
  model: z.string().trim().min(1, 'Model is required').max(60),
  year: z
    .number({ invalid_type_error: 'Year must be a number' })
    .int()
    .min(1950, 'Invalid year')
    .max(2100, 'Invalid year')
    .nullable()
    .optional()
    .transform((v) => v ?? null),
  licensePlate: z.string().trim().min(2, 'License plate is required').max(15).transform(normalizePlate),
  vin: z
    .string()
    .trim()
    .max(17, 'VIN must be at most 17 characters')
    .optional()
    .nullable()
    .transform((v) => (v ? v.toUpperCase() : null)),
});

export const createClientSchema = z.object({
  client: clientSchema,
  vehicle: vehicleSchema,
});

export const createVehicleSchema = vehicleSchema.extend({
  clientId: z.string().min(1),
});

const mileage = z
  .number({ invalid_type_error: 'Mileage must be a number' })
  .int()
  .min(0, 'Mileage cannot be negative')
  .max(5_000_000, 'Mileage is too large')
  .nullable()
  .optional();

const dateInput = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD');

export const createInspectionSchema = z.object({
  vehicleId: z.string().min(1),
  mileage,
});

/** undefined = leave unchanged, null = clear */
export const updateInspectionSchema = z.object({
  mileage,
  nextServiceDate: dateInput.nullable().optional(),
  nextServiceMileage: mileage,
  summary: z.string().max(3000).nullable().optional(),
  /** Quick action: mark every unrated item with this color */
  markUnrated: z.enum(SEVERITIES).optional(),
});

export const updateItemSchema = z.object({
  severity: z.enum(SEVERITIES).nullable().optional(),
  comment: z.string().max(1000, 'Comment must be at most 1000 characters').nullable().optional(),
  estimatedCost: z
    .number({ invalid_type_error: 'Price must be a number' })
    .int()
    .min(0)
    .max(100_000_000)
    .nullable()
    .optional(),
  /** Remove photo: photoUrl = null. Photos are set only via /api/uploads */
  photoUrl: z.null().optional(),
});

export const shareEmailSchema = z.object({
  email: z.string().trim().toLowerCase().email('Invalid email address').optional(),
});
