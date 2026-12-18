import type { TradeCategory, UserRole } from "@/types/database";

export const MIN_PASSWORD_LENGTH = 8;
export const OTP_LENGTH = 6;
/**
 * Password reset link lifetime. Mirrors Supabase Auth "Email OTP Expiration"
 * (hosted default 3600 s). Update both together if the dashboard value changes.
 */
export const PASSWORD_RESET_LINK_TTL_MINUTES = 60;
/** Supabase Auth only sends one recovery email per address every 60 s. */
export const PASSWORD_RESET_RESEND_COOLDOWN_SECONDS = 60;
export const PENDING_VERIFY_STORAGE_KEY = "toolmate_pending_verify_v1";
export const KTP_MAX_FILE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_KTP_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export const TECH_EXPERIENCE_OPTIONS = [
  "< 1 year",
  "1–3 years",
  "3–5 years",
  "5+ years",
] as const;

export const TECH_CERTIFICATION_OPTIONS = [
  "None",
  "BNSP",
  "BLK",
  "AKLI",
  "Other",
] as const;

export const TECH_PAYOUT_BANK_OPTIONS = [
  "BCA",
  "Mandiri",
  "BNI",
  "BRI",
  "BSI",
  "CIMB Niaga",
  "Other Bank",
] as const;

export type TechnicianVerificationStatus =
  | "PENDING_REVIEW"
  | "APPROVED"
  | "VERIFIED"
  | "REJECTED";

export interface AuthUserView {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  consentAt: string | null;
  avatarUrl?: string | null;
  phone?: string | null;
  tradeCategory?: TradeCategory;
  specialty?: string;
  serviceArea?: string;
  privateBaseAddress?: string | null;
  baseCoords?: { lat: number; lng: number } | null;
  serviceRadiusKm?: number | null;
  experienceYears?: string | null;
  certification?: string | null;
  ktpPhotoUrl?: string | null;
  selfieKtpUrl?: string | null;
  domicileDocUrl?: string | null;
  skckDocUrl?: string | null;
  kkDocUrl?: string | null;
  workToolsUrl?: string | null;
  portfolioRatingUrl?: string | null;
  certificationPhotoUrl?: string | null;
  openToPartnerTraining?: boolean;
  payoutBankName?: string | null;
  payoutAccountNumber?: string | null;
  payoutAccountHolder?: string | null;
  bankBookUrl?: string | null;
  recommenderName?: string | null;
  recommenderPhone?: string | null;
  isVerified?: boolean;
  technicianId?: string | null;
  verificationStatus?: TechnicianVerificationStatus;
  rejectionReason?: string | null;
}

export interface PendingVerificationPayload {
  email: string;
  role?: UserRole;
  fullName?: string;
  phone?: string;
  specialty?: string;
  tradeCategory?: TradeCategory;
  serviceArea?: string;
  privateBaseAddress?: string;
  baseCoords?: { lat: number; lng: number };
  serviceRadiusKm?: number;
  experienceYears?: string;
  certification?: string;
  ktpPhotoUrl?: string;
  selfieKtpUrl?: string;
  domicileDocUrl?: string;
  skckDocUrl?: string;
  kkDocUrl?: string;
  workToolsUrl?: string;
  portfolioRatingUrl?: string;
  certificationPhotoUrl?: string;
  openToPartnerTraining?: boolean;
  payoutBankName?: string;
  payoutAccountNumber?: string;
  payoutAccountHolder?: string;
  bankBookUrl?: string;
  recommenderName?: string;
  recommenderPhone?: string;
  consentAt?: string;
}

export interface TechnicianSignupFields {
  phone: string;
  experienceYears: string;
  certification?: string;
  ktpPhotoUrl: string;
  selfieKtpUrl?: string;
  domicileDocUrl?: string;
  skckDocUrl?: string;
  kkDocUrl?: string;
  workToolsUrl?: string;
  portfolioRatingUrl?: string;
  certificationPhotoUrl?: string;
  openToPartnerTraining?: boolean;
  payoutBankName?: string;
  payoutAccountNumber?: string;
  payoutAccountHolder?: string;
  bankBookUrl?: string;
  recommenderName: string;
  recommenderPhone: string;
  serviceArea?: string;
  privateBaseAddress?: string;
  baseCoords?: { lat: number; lng: number };
  serviceRadiusKm?: number;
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

export function normalizePhoneNumber(raw: string): string {
  return (raw || "").trim().replace(/\s+/g, " ");
}

export function validatePhoneNumber(
  raw: string,
  fieldLabel = "Phone / WhatsApp number"
): ValidationOutcome<string> {
  const normalized = normalizePhoneNumber(raw);
  const digits = normalized.replace(/\D+/g, "");
  if (digits.length < 9 || digits.length > 16) {
    return {
      ok: false,
      error: `Enter a valid ${fieldLabel} (9 to 15 digits).`,
    };
  }
  return { ok: true, data: normalized.slice(0, 32) };
}

export function validateKtpUploadFile(file: {
  type?: string | null;
  size: number;
}): ValidationOutcome<true> {
  const mime = (file.type || "").toLowerCase();
  if (!(ALLOWED_KTP_MIME_TYPES as readonly string[]).includes(mime)) {
    return {
      ok: false,
      error: "Upload your KTP photo as JPG, PNG, or WebP.",
    };
  }
  if (!Number.isFinite(file.size) || file.size <= 0) {
    return {
      ok: false,
      error: "Selected KTP photo file is empty.",
    };
  }
  if (file.size > KTP_MAX_FILE_BYTES) {
    return {
      ok: false,
      error: "KTP photo must be 5 MB or smaller.",
    };
  }
  return { ok: true, data: true };
}

export function validateTechnicianSignupFields(
  input: Partial<TechnicianSignupFields>
): ValidationOutcome<TechnicianSignupFields> {
  const phoneCheck = validatePhoneNumber(
    input.phone || "",
    "active Phone / WhatsApp number"
  );
  if (!phoneCheck.ok || !phoneCheck.data) {
    return { ok: false, error: phoneCheck.error };
  }

  const experienceYears = (input.experienceYears || "").trim();
  if (!experienceYears) {
    return {
      ok: false,
      error: "Select your years of repair experience.",
    };
  }

  const ktpPhotoUrl = (input.ktpPhotoUrl || "").trim();
  if (!ktpPhotoUrl) {
    return {
      ok: false,
      error: "Upload your KTP identity photo for technician verification.",
    };
  }

  const recommenderName = (input.recommenderName || "").trim();
  if (recommenderName.length < 2) {
    return {
      ok: false,
      error: "Enter your community recommender's name.",
    };
  }

  const recPhoneCheck = validatePhoneNumber(
    input.recommenderPhone || "",
    "recommender phone number"
  );
  if (!recPhoneCheck.ok || !recPhoneCheck.data) {
    return { ok: false, error: recPhoneCheck.error };
  }

  const rawCert = (input.certification || "").trim();
  const certification =
    rawCert && rawCert.toLowerCase() !== "none" ? rawCert.slice(0, 80) : "";

  return {
    ok: true,
    data: {
      phone: phoneCheck.data,
      experienceYears: experienceYears.slice(0, 32),
      certification,
      ktpPhotoUrl,
      ...(input.selfieKtpUrl?.trim()
        ? { selfieKtpUrl: input.selfieKtpUrl.trim() }
        : {}),
      ...(input.domicileDocUrl?.trim()
        ? { domicileDocUrl: input.domicileDocUrl.trim() }
        : {}),
      ...(input.skckDocUrl?.trim()
        ? { skckDocUrl: input.skckDocUrl.trim() }
        : {}),
      ...(input.kkDocUrl?.trim() ? { kkDocUrl: input.kkDocUrl.trim() } : {}),
      ...(input.workToolsUrl?.trim()
        ? { workToolsUrl: input.workToolsUrl.trim() }
        : {}),
      ...(input.portfolioRatingUrl?.trim()
        ? { portfolioRatingUrl: input.portfolioRatingUrl.trim() }
        : {}),
      ...(input.certificationPhotoUrl?.trim()
        ? { certificationPhotoUrl: input.certificationPhotoUrl.trim() }
        : {}),
      ...(typeof input.openToPartnerTraining === "boolean"
        ? { openToPartnerTraining: input.openToPartnerTraining }
        : {}),
      ...(input.payoutBankName?.trim()
        ? { payoutBankName: input.payoutBankName.trim().slice(0, 60) }
        : {}),
      ...(input.payoutAccountNumber?.trim()
        ? { payoutAccountNumber: input.payoutAccountNumber.trim().slice(0, 40) }
        : {}),
      ...(input.payoutAccountHolder?.trim()
        ? { payoutAccountHolder: input.payoutAccountHolder.trim().slice(0, 100) }
        : {}),
      ...(input.bankBookUrl?.trim()
        ? { bankBookUrl: input.bankBookUrl.trim() }
        : {}),
      recommenderName: recommenderName.slice(0, 100),
      recommenderPhone: recPhoneCheck.data,
    },
  };
}

export function isTechnicianPendingVerification(
  authUser: AuthUserView | null | undefined
): boolean {
  if (!authUser || authUser.role !== "technician") {
    return false;
  }
  if (authUser.isVerified === true) {
    return false;
  }
  return (
    authUser.isVerified === false ||
    authUser.verificationStatus === "PENDING_REVIEW" ||
    authUser.verificationStatus === "REJECTED"
  );
}

export function normalizeOtpInput(raw: string): string {
  return (raw || "").replace(/\D+/g, "").slice(0, OTP_LENGTH);
}

export function validateOtpCode(raw: string): ValidationOutcome<string> {
  const code = normalizeOtpInput(raw);
  if (code.length < OTP_LENGTH) {
    return {
      ok: false,
      error: "Enter all 6 digits from your verification email.",
    };
  }
  return { ok: true, data: code };
}

export function isEmailNotConfirmedError(rawError?: string | null): boolean {
  const msg = (rawError || "").toLowerCase();
  return (
    msg.includes("email not confirmed") ||
    msg.includes("email_not_confirmed") ||
    msg.includes("confirm your email")
  );
}

export type AuthErrorContext = "signin" | "signup" | "verify_otp" | "resend_otp";

export function mapAuthErrorMessage(
  rawError?: string | null,
  context: AuthErrorContext = "signin"
): string {
  const msg = (rawError || "").trim().toLowerCase();

  if (isEmailNotConfirmedError(msg)) {
    return "Your email is not verified yet. Enter the 6-digit code sent to your inbox to continue.";
  }

  if (
    msg.includes("rate limit") ||
    msg.includes("too many requests") ||
    msg.includes("for security purposes") ||
    msg.includes("over_email_send_rate_limit")
  ) {
    return "Too many attempts right now. Please wait a minute and try again.";
  }

  if (
    msg.includes("weak password") ||
    msg.includes("password should be at least") ||
    msg.includes("password is too short")
  ) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  }

  if (
    msg.includes("expired") ||
    msg.includes("otp_expired")
  ) {
    return "This verification code has expired. Tap Resend Code to get a new one.";
  }

  if (
    context === "verify_otp" &&
    (msg.includes("invalid") ||
      msg.includes("token") ||
      msg.includes("otp") ||
      msg.includes("mismatch") ||
      msg.includes("not found"))
  ) {
    return "That code is incorrect or expired. Check your email or request a new code.";
  }

  if (
    msg.includes("invalid login credentials") ||
    msg.includes("invalid_credentials")
  ) {
    return "Incorrect email or password. Please try again.";
  }

  if (
    msg.includes("user already registered") ||
    msg.includes("already been registered") ||
    msg.includes("already exists")
  ) {
    return "Unable to complete sign up with those details. If you already have an account, try signing in.";
  }

  if (
    msg.includes("network") ||
    msg.includes("failed to fetch") ||
    msg.includes("timeout")
  ) {
    return "Connection issue. Check your internet and try again.";
  }

  switch (context) {
    case "verify_otp":
      return "We could not verify that code right now. Please try again.";
    case "resend_otp":
      return "Unable to send a new code right now. Please wait a moment and try again.";
    case "signup":
      return "Unable to create your account right now. Please check your details and try again.";
    case "signin":
    default:
      return "Unable to sign in right now. Check your email and password and try again.";
  }
}

export function savePendingVerification(
  payload: PendingVerificationPayload,
  storage?: Pick<Storage, "setItem"> | null
): void {
  const target =
    storage !== undefined
      ? storage
      : typeof window !== "undefined"
        ? window.sessionStorage
        : null;
  if (!target) return;
  try {
    target.setItem(
      PENDING_VERIFY_STORAGE_KEY,
      JSON.stringify({
        ...payload,
        email: normalizeEmail(payload.email),
      })
    );
  } catch {
    // Ignore storage errors
  }
}

export function readPendingVerification(
  storage?: Pick<Storage, "getItem"> | null
): PendingVerificationPayload | null {
  const target =
    storage !== undefined
      ? storage
      : typeof window !== "undefined"
        ? window.sessionStorage
        : null;
  if (!target) return null;
  try {
    const raw = target.getItem(PENDING_VERIFY_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PendingVerificationPayload>;
    if (!parsed.email || !isValidEmail(parsed.email)) return null;
    return {
      email: normalizeEmail(parsed.email),
      role: isValidUserRole(parsed.role) ? parsed.role : undefined,
      fullName:
        typeof parsed.fullName === "string" && parsed.fullName.trim()
          ? parsed.fullName.trim()
          : undefined,
      phone:
        typeof parsed.phone === "string" && parsed.phone.trim()
          ? parsed.phone.trim()
          : undefined,
      specialty:
        typeof parsed.specialty === "string" && parsed.specialty.trim()
          ? parsed.specialty.trim()
          : undefined,
      tradeCategory:
        parsed.tradeCategory === "ac" ||
        parsed.tradeCategory === "plumbing" ||
        parsed.tradeCategory === "electrical"
          ? parsed.tradeCategory
          : undefined,
      serviceArea:
        typeof parsed.serviceArea === "string" && parsed.serviceArea.trim()
          ? parsed.serviceArea.trim()
          : undefined,
      privateBaseAddress:
        typeof parsed.privateBaseAddress === "string" &&
        parsed.privateBaseAddress.trim()
          ? parsed.privateBaseAddress.trim()
          : undefined,
      baseCoords:
        parsed.baseCoords &&
        typeof parsed.baseCoords.lat === "number" &&
        typeof parsed.baseCoords.lng === "number"
          ? { lat: parsed.baseCoords.lat, lng: parsed.baseCoords.lng }
          : undefined,
      serviceRadiusKm:
        typeof parsed.serviceRadiusKm === "number" &&
        Number.isFinite(parsed.serviceRadiusKm)
          ? parsed.serviceRadiusKm
          : undefined,
      experienceYears:
        typeof parsed.experienceYears === "string" &&
        parsed.experienceYears.trim()
          ? parsed.experienceYears.trim()
          : undefined,
      certification:
        typeof parsed.certification === "string" && parsed.certification.trim()
          ? parsed.certification.trim()
          : undefined,
      ktpPhotoUrl:
        typeof parsed.ktpPhotoUrl === "string" && parsed.ktpPhotoUrl.trim()
          ? parsed.ktpPhotoUrl.trim()
          : undefined,
      selfieKtpUrl:
        typeof parsed.selfieKtpUrl === "string" && parsed.selfieKtpUrl.trim()
          ? parsed.selfieKtpUrl.trim()
          : undefined,
      domicileDocUrl:
        typeof parsed.domicileDocUrl === "string" && parsed.domicileDocUrl.trim()
          ? parsed.domicileDocUrl.trim()
          : undefined,
      skckDocUrl:
        typeof parsed.skckDocUrl === "string" && parsed.skckDocUrl.trim()
          ? parsed.skckDocUrl.trim()
          : undefined,
      kkDocUrl:
        typeof parsed.kkDocUrl === "string" && parsed.kkDocUrl.trim()
          ? parsed.kkDocUrl.trim()
          : undefined,
      workToolsUrl:
        typeof parsed.workToolsUrl === "string" && parsed.workToolsUrl.trim()
          ? parsed.workToolsUrl.trim()
          : undefined,
      portfolioRatingUrl:
        typeof parsed.portfolioRatingUrl === "string" &&
        parsed.portfolioRatingUrl.trim()
          ? parsed.portfolioRatingUrl.trim()
          : undefined,
      certificationPhotoUrl:
        typeof parsed.certificationPhotoUrl === "string" &&
        parsed.certificationPhotoUrl.trim()
          ? parsed.certificationPhotoUrl.trim()
          : undefined,
      openToPartnerTraining:
        typeof parsed.openToPartnerTraining === "boolean"
          ? parsed.openToPartnerTraining
          : undefined,
      payoutBankName:
        typeof parsed.payoutBankName === "string" && parsed.payoutBankName.trim()
          ? parsed.payoutBankName.trim()
          : undefined,
      payoutAccountNumber:
        typeof parsed.payoutAccountNumber === "string" &&
        parsed.payoutAccountNumber.trim()
          ? parsed.payoutAccountNumber.trim()
          : undefined,
      payoutAccountHolder:
        typeof parsed.payoutAccountHolder === "string" &&
        parsed.payoutAccountHolder.trim()
          ? parsed.payoutAccountHolder.trim()
          : undefined,
      bankBookUrl:
        typeof parsed.bankBookUrl === "string" && parsed.bankBookUrl.trim()
          ? parsed.bankBookUrl.trim()
          : undefined,
      recommenderName:
        typeof parsed.recommenderName === "string" &&
        parsed.recommenderName.trim()
          ? parsed.recommenderName.trim()
          : undefined,
      recommenderPhone:
        typeof parsed.recommenderPhone === "string" &&
        parsed.recommenderPhone.trim()
          ? parsed.recommenderPhone.trim()
          : undefined,
      consentAt:
        typeof parsed.consentAt === "string" && parsed.consentAt.trim()
          ? parsed.consentAt.trim()
          : undefined,
    };
  } catch {
    return null;
  }
}

export function clearPendingVerification(
  storage?: Pick<Storage, "removeItem"> | null
): void {
  const target =
    storage !== undefined
      ? storage
      : typeof window !== "undefined"
        ? window.sessionStorage
        : null;
  if (!target) return;
  try {
    target.removeItem(PENDING_VERIFY_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
