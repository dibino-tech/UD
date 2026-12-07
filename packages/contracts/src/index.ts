import { z } from 'zod';

export const Role = { ADMIN: 'ADMIN', ACCOUNTANT: 'ACCOUNTANT', OPERATOR: 'OPERATOR' } as const;
export const roleSchema = z.enum(Role);
export type Role = z.infer<typeof roleSchema>;

export const passwordSchema = z.string().min(8, 'validation.password.min').regex(/[A-Za-z]/, 'validation.password.letter').regex(/[0-9]/, 'validation.password.number');
export const emailSchema = z.string().trim().toLowerCase().email('validation.email.invalid').max(254);
export const userIdSchema = z.string().regex(/^[0-9a-f]{24}$/i, 'validation.id.invalid');
export const userSchema = z.object({
  id: z.string().min(1), email: emailSchema, fullName: z.string().trim().min(1).max(120),
  role: roleSchema, isActive: z.boolean(), lastLoginAt: z.string().datetime().nullable(),
  createdAt: z.string().datetime(), updatedAt: z.string().datetime(),
});
export type UserDto = z.infer<typeof userSchema>;

export const createUserSchema = z.object({ email: emailSchema, fullName: z.string().trim().min(1).max(120), role: roleSchema, password: passwordSchema });
export type CreateUserInput = z.infer<typeof createUserSchema>;
export const updateUserSchema = z.object({ fullName: z.string().trim().min(1).max(120).optional(), role: roleSchema.optional(), isActive: z.boolean().optional(), password: passwordSchema.optional() }).refine((value) => Object.keys(value).length > 0, 'validation.object.empty');
export type UpdateUserInput = z.infer<typeof updateUserSchema>;

export const listUsersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1), pageSize: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(120).optional(), role: roleSchema.optional(), isActive: z.enum(['true', 'false']).transform((value) => value === 'true').optional(),
  sortBy: z.enum(['createdAt', 'fullName', 'email']).default('createdAt'), sortOrder: z.enum(['asc', 'desc']).default('desc'),
});
export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;
export const paginatedSchema = <T extends z.ZodType>(item: T) => z.object({ items: z.array(item), meta: z.object({ page: z.number().int(), pageSize: z.number().int(), total: z.number().int(), totalPages: z.number().int() }) });

export const loginSchema = z.object({ email: emailSchema, password: z.string().min(1) });
export type LoginInput = z.infer<typeof loginSchema>;
export const loginResponseSchema = z.object({ accessToken: z.string().min(1), user: userSchema });
export const errorResponseSchema = z.object({ statusCode: z.number().int(), code: z.string(), message: z.string(), details: z.unknown().optional() });
export type ErrorResponse = z.infer<typeof errorResponseSchema>;
export const ErrorCode = {
  INVALID_CREDENTIALS: 'INVALID_CREDENTIALS', EMAIL_TAKEN: 'EMAIL_TAKEN', LAST_ADMIN: 'LAST_ADMIN',
  SELF_MODIFICATION_FORBIDDEN: 'SELF_MODIFICATION_FORBIDDEN', FORBIDDEN: 'FORBIDDEN', UNAUTHORIZED: 'UNAUTHORIZED', NOT_FOUND: 'NOT_FOUND', INTERNAL_ERROR: 'INTERNAL_ERROR',
} as const;
export type ErrorCode = typeof ErrorCode[keyof typeof ErrorCode];
