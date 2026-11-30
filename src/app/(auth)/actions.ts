'use server'

import { optionalEnv } from '@/lib/shared'
import { redirect } from 'next/navigation'
import { fail, ok, toActionError, type ActionResult } from '@/lib/actions/result'
import { publicEnv } from '@/lib/env'
import { clientIp, limiters } from '@/lib/rate-limit'
import { safeRedirectPath } from '@/lib/safe-redirect'
import { createClient } from '@/lib/supabase/server'
import {
  forgotPasswordSchema,
  resetPasswordSchema,
  signInSchema,
  signUpSchema,
} from '@/lib/validation'

const GENERIC_SIGN_IN_ERROR = 'Incorrect email or password.'

async function enforceAuthLimit(): Promise<ActionResult<never> | null> {
  const result = limiters.auth.check(`auth:${await clientIp()}`)
  return result.allowed
    ? null
    : fail('rate_limited', 'Too many attempts. Please wait a few minutes and try again.')
}

export async function signUp(
  input: unknown,
  next?: string,
): Promise<ActionResult<{ needsConfirmation: boolean }>> {
  const limited = await enforceAuthLimit()
  if (limited) return limited
  try {
    const values = signUpSchema.parse(input)
    const destination = safeRedirectPath(next)
    const supabase = await createClient()
    const { data, error } = await supabase.auth.signUp({
      email: values.email,
      password: values.password,
      options: {
        data: { full_name: values.fullName },
        emailRedirectTo: `${publicEnv.appUrl}/auth/callback?next=${encodeURIComponent(destination)}`,
      },
    })
    if (error) {
      if (error.code === 'weak_password')
        return fail('validation', error.message, { password: error.message })
      if (error.code === 'user_already_exists')
        return fail('conflict', 'An account with this email already exists. Try signing in.')
      console.error('[auth.signUp]', error.code)
      return fail('unknown', 'We could not create your account. Please try again.')
    }
    return ok({ needsConfirmation: !data.session })
  } catch (err) {
    return toActionError(err, 'auth.signUp')
  }
}

export async function signIn(
  input: unknown,
  next?: string,
): Promise<ActionResult<{ redirectTo: string }>> {
  const limited = await enforceAuthLimit()
  if (limited) return limited
  try {
    const values = signInSchema.parse(input)
    const supabase = await createClient()
    const { error } = await supabase.auth.signInWithPassword(values)
    if (error) {
      if (error.code === 'email_not_confirmed') {
        return fail('forbidden', 'Please confirm your email first. Check your inbox for the link.')
      }
      return fail('forbidden', GENERIC_SIGN_IN_ERROR)
    }
    return ok({ redirectTo: safeRedirectPath(next) })
  } catch (err) {
    return toActionError(err, 'auth.signIn')
  }
}

export async function signInToDemo(): Promise<ActionResult<never>> {
  const email = optionalEnv('DEMO_USER_EMAIL')
  const password = optionalEnv('DEMO_USER_PASSWORD')
  if (!email || !password) return fail('not_configured', 'The demo is not available right now.')
  const limited = await enforceAuthLimit()
  if (limited) return limited

  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) {
    console.error('[auth.demo]', error.code)
    return fail('unknown', 'The demo is not available right now.')
  }
  redirect('/w/demo')
}

export async function requestPasswordReset(input: unknown): Promise<ActionResult> {
  const ip = await clientIp()
  if (!limiters.passwordReset.check(`reset:${ip}`).allowed) {
    return fail('rate_limited', 'Too many reset requests. Please try again later.')
  }
  try {
    const { email } = forgotPasswordSchema.parse(input)
    const supabase = await createClient()
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${publicEnv.appUrl}/auth/callback?next=/reset-password`,
    })
    if (error) console.error('[auth.reset]', error.code)
    return ok()
  } catch (err) {
    return toActionError(err, 'auth.reset')
  }
}

export async function updatePassword(input: unknown): Promise<ActionResult> {
  try {
    const { password } = resetPasswordSchema.parse(input)
    const supabase = await createClient()
    const { data: userData } = await supabase.auth.getUser()
    if (!userData.user) return fail('forbidden', 'Your reset link has expired. Request a new one.')
    const { error } = await supabase.auth.updateUser({ password })
    if (error) {
      if (error.code === 'same_password')
        return fail('validation', 'Choose a password you have not used before.', {
          password: 'Choose a new password',
        })
      if (error.code === 'weak_password')
        return fail('validation', error.message, { password: error.message })
      console.error('[auth.updatePassword]', error.code)
      return fail('unknown', 'We could not update your password. Please try again.')
    }
    return ok()
  } catch (err) {
    return toActionError(err, 'auth.updatePassword')
  }
}

export async function signOut(): Promise<void> {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/login')
}
