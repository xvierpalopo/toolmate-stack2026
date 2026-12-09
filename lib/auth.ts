import type { UserRole } from "@/types/database";

export const MIN_PASSWORD_LENGTH = 6;

export interface AuthUserView {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  consentAt: string | null;
}

export interface SignInInput {
  email: string;
  password: string;
}

export interface SignUpInput {
  fullName: string;
  email: string;
  password: string;
  role: UserRole;
  agreedTerms: boolean;
}

export interface ValidationOutcome<T> {
  ok: boolean;
  error?: string;
  data?: T;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return EMAIL_REGEX.test(normalizeEmail(email));
}

export function isValidUserRole(value: unknown): value is UserRole {
  return value === "homeowner" || value === "technician";
}

export function validateSignInInput(
  input: SignInInput
): ValidationOutcome<{ email: string; password: string }> {
  const email = normalizeEmail(input.email || "");
  const password = input.password || "";

  if (!isValidEmail(email)) {
    return { ok: false, error: "Enter a valid email address." };
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    return {
      ok: false,
      error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`,
    };
  }
  return { ok: true, data: { email, password } };
}

export function validateSignUpInput(
  input: SignUpInput
): ValidationOutcome<{
  fullName: string;
  email: string;
  password: string;
  role: UserRole;
}> {
  const fullName = (input.fullName || "").trim();
  const email = normalizeEmail(input.email || "");
  const password = input.password || "";

  if (fullName.length < 2) {
    return { ok: false, error: "Enter your full name." };
  }
  if (fullName.length > 100) {
    return { ok: false, error: "Full name is too long." };
  }
  if (!isValidEmail(email)) {
    return { ok: false, error: "Enter a valid email address." };
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    return {
      ok: false,
      error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`,
    };
  }
  if (!isValidUserRole(input.role)) {
    return { ok: false, error: "Choose Homeowner or Technician." };
  }
  if (!input.agreedTerms) {
    return {
      ok: false,
      error:
        "Please agree to ToolMate's Terms of Service and Privacy Policy to continue.",
    };
  }

  return {
    ok: true,
    data: { fullName, email, password, role: input.role },
  };
}

export function validateForgotPasswordInput(input: {
  email: string;
}): ValidationOutcome<{ email: string }> {
  const email = normalizeEmail(input.email || "");
  if (!isValidEmail(email)) {
    return { ok: false, error: "Enter a valid email address." };
  }
  return { ok: true, data: { email } };
}
