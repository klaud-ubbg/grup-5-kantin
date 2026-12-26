import { z } from 'zod';
import { ApiError } from './errors';

/** Allowed image reference: empty, site/API-relative ('/menu/…', '/uploads/…') or http(s). */
export const imageUrlSchema = z
  .string()
  .trim()
  .max(500, 'Image URL is too long (max 500 characters).')
  .refine(
    (value) => value === '' || (value.startsWith('/') && !value.startsWith('//')) || /^https?:\/\//i.test(value),
    'Image must be a PNG upload or a valid URL.'
  );

export const createOrderSchema = z.object({
  customerName: z
    .string({ error: 'Please enter your name.' })
    .trim()
    .min(2, 'Please enter your name (at least 2 characters).')
    .max(50, 'Name is too long (max 50 characters).'),
  orderType: z.enum(['pickup', 'dine_in'], { error: 'Order type must be pickup or dine_in.' }).default('pickup'),
  note: z.string().trim().max(200, 'Note is too long (max 200 characters).').optional().default(''),
  items: z
    .array(
      z.object({
        menuItemId: z.uuid('Invalid menu item id.'),
        quantity: z
          .number({ error: 'Quantity is required.' })
          .int('Quantity must be a whole number.')
          .min(1, 'Quantity must be at least 1.')
          .max(20, 'Maximum 20 per item.'),
        note: z.string().trim().max(100, 'Item note is too long.').optional().default(''),
      }),
      { error: 'Your cart is empty.' }
    )
    .min(1, 'Your cart is empty.')
    .max(20, 'Too many different items in one order (max 20).'),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;

export const registerSchema = z.object({
  name: z
    .string({ error: 'Please enter your name.' })
    .trim()
    .min(2, 'Name is too short (at least 2 characters).')
    .max(60, 'Name is too long (max 60 characters).'),
  email: z.string().trim().toLowerCase().email('Please enter a valid email address.').max(120, 'Email is too long.'),
  password: z
    .string({ error: 'Password is required.' })
    .min(8, 'Password must be at least 8 characters.')
    .max(72, 'Password is too long (max 72 characters).'),
  role: z.enum(['customer', 'staff'], { error: 'Role must be customer or staff.' }).default('customer'),
});

export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Please enter a valid email address.'),
  password: z.string({ error: 'Password is required.' }).min(1, 'Password is required.').max(72, 'Password is too long.'),
});

export type LoginInput = z.infer<typeof loginSchema>;

export const updateStatusSchema = z.object({
  status: z.enum(['preparing', 'ready', 'completed', 'cancelled'], {
    error: 'Status must be preparing, ready, completed or cancelled.',
  }),
  note: z.string().trim().max(200, 'Note is too long (max 200 characters).').optional(),
});

export const createMenuItemSchema = z.object({
  categoryId: z.uuid('Please choose a category.'),
  name: z.string().trim().min(2, 'Name is too short.').max(80, 'Name is too long (max 80 characters).'),
  description: z.string().trim().max(300, 'Description is too long (max 300 characters).').optional().default(''),
  price: z.number().int('Price must be a whole number of Rupiah.').min(500, 'Minimum price is Rp 500.').max(500000, 'Maximum price is Rp 500.000.'),
  imageUrl: imageUrlSchema.optional().default(''),
  badge: z.string().trim().max(20, 'Badge is too long (max 20 characters).').nullable().optional().default(null),
  prepMinutes: z.number().int().min(1, 'Prep time must be at least 1 minute.').max(60, 'Prep time max 60 minutes.').default(5),
  isAvailable: z.boolean().default(true),
  isFeatured: z.boolean().default(false),
});

export const updateMenuItemSchema = z
  .object({
    categoryId: z.uuid('Invalid category id.').optional(),
    name: z.string().trim().min(2, 'Name is too short.').max(80, 'Name is too long.').optional(),
    description: z.string().trim().max(300, 'Description is too long.').optional(),
    price: z.number().int('Price must be a whole number.').min(500, 'Minimum price is Rp 500.').max(500000, 'Maximum price is Rp 500.000.').optional(),
    imageUrl: imageUrlSchema.optional(),
    badge: z.string().trim().max(20, 'Badge is too long.').nullable().optional(),
    prepMinutes: z.number().int().min(1).max(60).optional(),
    isAvailable: z.boolean().optional(),
    isFeatured: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, { message: 'No changes were provided.' });

export function parseWithSchema<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    const issue = result.error.issues[0];
    const field = issue && issue.path.length > 0 ? issue.path.join('.') : undefined;
    const message = issue?.message ?? 'Invalid request body.';
    throw new ApiError(400, field && !/name|cart|quantity|price|status|note|badge|prep|category|email|password|role|image/i.test(message) ? `${field}: ${message}` : message, 'validation_error', {
      issues: result.error.issues.map((item) => ({ path: item.path.join('.'), message: item.message })),
    });
  }
  return result.data;
}
