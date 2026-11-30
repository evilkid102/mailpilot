import { z } from 'zod'

const email = z.string().trim().toLowerCase().email('Enter a valid email address').max(254)
const password = z
  .string()
  .min(10, 'Use at least 10 characters')
  .max(72, 'Use 72 characters or fewer')
const hexColor = z
  .string()
  .trim()
  .regex(/^#[0-9a-fA-F]{6}$/, 'Use a hex colour like #2563EB')

export const signUpSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter your name').max(120),
  email,
  password,
})
export const signInSchema = z.object({ email, password: z.string().min(1, 'Enter your password') })
export const forgotPasswordSchema = z.object({ email })
export const resetPasswordSchema = z
  .object({ password, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { message: 'Passwords do not match', path: ['confirm'] })

const RESERVED_SLUGS = new Set(['demo', 'admin', 'api', 'app', 'new', 'settings', 'www'])
export const workspaceSchema = z.object({
  name: z.string().trim().min(2, 'Use at least 2 characters').max(80),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9](?:[a-z0-9-]{1,46}[a-z0-9])$/, '3–48 lowercase letters, numbers or dashes')
    .refine((s) => !RESERVED_SLUGS.has(s), 'That URL is reserved'),
})

export const inviteSchema = z.object({ email, role: z.enum(['admin', 'member']) })

export const mailboxSchema = z.object({
  name: z.string().trim().min(1, 'Name the mailbox').max(80),
  address: z.union([email, z.literal('')]).default(''),
})

export const departmentSchema = z.object({
  name: z.string().trim().min(1, 'Name the department').max(80),
  description: z.string().trim().max(300).default(''),
  notifyEmail: z.union([email, z.literal('')]).default(''),
})

export const categorySchema = z.object({
  key: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z][a-z0-9_]{1,39}$/, '2–40 lowercase letters, numbers, underscores'),
  name: z.string().trim().min(1, 'Name the category').max(60),
  description: z.string().trim().max(400).default(''),
  keywords: z.string().trim().max(1000).default(''),
  color: hexColor,
})

export const destinationSchema = z.object({
  kind: z.enum(['slack', 'webhook']),
  name: z.string().trim().min(1, 'Name the destination').max(80),
  url: z.string().trim().url('Enter a full URL').max(500),
})

export const testEmailSchema = z.object({
  mailboxId: z.string().uuid(),
  fromName: z.string().trim().max(200).default(''),
  fromAddress: email,
  subject: z.string().trim().min(1, 'Add a subject').max(500),
  body: z.string().trim().min(1, 'Add a message').max(20000),
})

export const draftSchema = z.object({
  body: z.string().trim().min(1, 'The reply is empty').max(10000),
})

export const workspaceSettingsSchema = z.object({
  name: workspaceSchema.shape.name,
  reviewThreshold: z.coerce.number().min(0).max(100),
})

export function slugify(name: string): string {
  const slug = name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
    .replace(/-+$/g, '')
  return slug.length >= 3 ? slug : `${slug || 'team'}-hq`
}
