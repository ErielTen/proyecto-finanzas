import { z } from 'zod'

export const emailSchema = z
  .string()
  .trim()
  .transform((value) => value.toLowerCase())
  .pipe(z.string().email('Email inválido').max(254, 'El email es demasiado largo'))

export const passwordSchema = z
  .string()
  .min(8, 'La contraseña debe tener al menos 8 caracteres')
  .max(72, 'La contraseña no puede exceder 72 caracteres')
  .refine(
    (value) => new TextEncoder().encode(value).length <= 72,
    'La contraseña no puede exceder 72 bytes UTF-8',
  )

export const credentialsSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
})

export type CredentialsInput = z.infer<typeof credentialsSchema>
