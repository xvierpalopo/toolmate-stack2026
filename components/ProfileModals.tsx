"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  Award,
  BadgeCheck,
  Bell,
  Building2,
  ChevronDown,
  FlaskConical,
  HelpCircle,
  MessageSquare,
  Plus,
  QrCode,
  RotateCcw,
  ShieldCheck,
  UserCheck,
  X,
} from "lucide-react";
import { formatRupiah, useDemoApp } from "@/components/DemoAppProvider";
import { DisplayModeInlineToggle } from "@/components/DisplayModeSwitcher";

export type ProfileModalKey =
  | "edit_profile"
  | "verification"
  | "escrow"
  | "payment_payout"
  | "preferences"
  | "help_safety"
  | "reset_confirm"
  | null;

const FAQ_ITEMS = [
  {
    q: "What if the technician cancels?",
    a: "If your technician cancels or doesn't respond within 15 minutes, 1-Tap Rebook lets you switch to the next nearest verified technician with zero extra fee—or cancel for an instant full refund.",
  },
  {
    q: "When is my Rp 35,000 fee released?",
    a: "Your Rp 35,000 inspection fee stays protected in Escrow until the technician arrives and either completes an approved repair (where Rp 35,000 is deducted from the total) or submits a Verified Inspection Report.",
  },
  {
    q: "What if I decline the quote?",
    a: "You are never forced to accept a repair quote. If you decline after on-site inspection, the technician must submit a photo + root-cause Verified Inspection Report so you keep the diagnosis for any future visit.",
  },
  {
    q: "Is it safe to touch a leaking AC near a socket?",
    a: "No—never touch wet walls, plugs, or breakers around electrical outlets. Turn off your room MCB switch from the main panel and wait for a KTP-verified technician.",
  },
];

function ModalShell({
  title,
  subtitle,
  badge,
  onClose,
  footer,
  children,
}: {
  title: string;
  subtitle?: string;
  badge?: React.ReactNode;
  onClose: () => void;
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[65] flex items-end justify-center p-0 @3xl:items-center @3xl:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <button
        type="button"
        aria-label={`Close ${title}`}
        onClick={onClose}
        className="absolute inset-0 z-[65] cursor-default bg-[#302421]/50"
      />
      <div className="relative z-[70] flex max-h-[85dvh] w-full max-w-md flex-col overflow-hidden rounded-t-[24px] border border-[#E6E1DE] bg-white animate-sheet-up @3xl:rounded-[20px]">
        <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-[#E6E1DE] @3xl:hidden" />

        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[#EFECE9] px-5 pt-4 pb-3">
          <div className="min-w-0 text-left">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-[17.5px] font-extrabold text-[#302421]">
                {title}
              </h2>
              {badge}
            </div>
            {subtitle && (
              <p className="mt-0.5 text-[12px] text-[#6B625E]">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-[#E6E1DE] bg-white text-[#302421] transition-colors hover:bg-[#FAF8F7] focus-visible:outline-2 focus-visible:outline-[#E63E32]"
          >
            <X size={16} strokeWidth={1.75} />
          </button>
        </div>

        <div
          className={`flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 py-4 ${
            footer ? "" : "pb-[max(1.25rem,env(safe-area-inset-bottom))]"
          }`}
        >
          {children}
        </div>

        {footer && (
          <div className="shrink-0 border-t border-[#EFECE9] bg-white px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

function ToggleRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] px-3.5 py-3 text-left">
      <div className="min-w-0 flex-1">
        <div className="font-display text-[13.5px] font-bold text-[#302421]">
          {label}
        </div>
        <p className="mt-0.5 text-[11.5px] leading-snug text-[#6B625E]">
          {description}
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors focus-visible:outline-2 focus-visible:outline-[#E63E32] ${
          checked ? "bg-[#E63E32]" : "bg-[#D6CFCB]"
        }`}
      >
        <span
          className={`h-5 w-5 rounded-full bg-white transition-transform ${
            checked ? "translate-x-5" : "translate-x-0"
          }`}
        />
      </button>
    </div>
  );
}

export function ProfileModals({
  activeModal,
  onClose,
  onProfileSaved,
  onResetConfirmed,
}: {
  activeModal: ProfileModalKey;
  onClose: () => void;
  onProfileSaved: (msg: string) => void;
  onResetConfirmed: () => void;
}) {
  if (!activeModal) return null;

  if (activeModal === "edit_profile") {
    return (
      <EditProfileModal
        onClose={onClose}
        onSaved={(name) => {
          onProfileSaved(`Profile updated for ${name}`);
          onClose();
        }}
      />
    );
  }

  if (activeModal === "verification") {
    return <VerificationStandardModal onClose={onClose} />;
  }

  if (activeModal === "escrow") {
    return <EscrowHowItWorksModal onClose={onClose} />;
  }

  if (activeModal === "payment_payout") {
    return <PaymentPayoutModal onClose={onClose} />;
  }

  if (activeModal === "preferences") {
    return <PreferencesModal onClose={onClose} />;
  }

  if (activeModal === "help_safety") {
    return <HelpSafetyModal onClose={onClose} />;
  }

  return (
    <ResetConfirmModal
      onClose={onClose}
      onConfirm={() => {
        onResetConfirmed();
        onClose();
      }}
    />
  );
}

function EditProfileModal({
  onClose,
  onSaved,
}: {
  onClose: () => void;
  onSaved: (name: string) => void;
}) {
  const {
    activeRole,
    homeownerProfile,
    technicianProfile,
    updateHomeownerProfile,
    updateTechnicianProfile,
  } = useDemoApp();
  const isTech = activeRole === "technician";

  const [fullName, setFullName] = useState(
    isTech ? technicianProfile.fullName : homeownerProfile.fullName
  );
  const [phone, setPhone] = useState(
    isTech ? technicianProfile.phone : homeownerProfile.phone
  );
  const [email, setEmail] = useState(
    isTech ? technicianProfile.email : homeownerProfile.email
  );
  const [fee, setFee] = useState(String(technicianProfile.baseInspectionFee));
  const [bio, setBio] = useState(technicianProfile.bio);
  const [error, setError] = useState<string | null>(null);

  function saveForm() {
    if (!fullName.trim()) {
      setError("Full name is required.");
      return;
    }
    if (!email.trim()) {
      setError("Email address is required.");
      return;
    }
    if (isTech) {
      const parsedFee = Math.max(15000, Number(fee) || 35000);
      updateTechnicianProfile({
        fullName: fullName.trim(),
        phone: phone.trim() || "+62 812-9876-5432",
        email: email.trim(),
        baseInspectionFee: parsedFee,
        bio: bio.trim(),
      });
    } else {
      updateHomeownerProfile({
        fullName: fullName.trim(),
        phone: phone.trim() || "+62 812-3456-7890",
        email: email.trim(),
      });
    }
    onSaved(fullName.trim());
  }

  return (
    <ModalShell
      title="Edit Profile"
      subtitle={
        isTech
          ? "Updates your public technician card & dashboard"
          : "Updates your homeowner name across bookings"
      }
      onClose={onClose}
      footer={
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="h-12 flex-1 rounded-xl border border-[#E6E1DE] bg-white font-display text-[13.5px] font-bold text-[#6B625E] transition-colors hover:bg-[#FAF8F7]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={saveForm}
            className="h-12 flex-[1.5] rounded-xl bg-[#E63E32] font-display text-[14px] font-bold text-white"
          >
            Save Changes
          </button>
        </div>
      }
    >
      <div className="space-y-3 text-left">
        <label className="block">
          <span className="text-[12px] font-bold text-[#302421]">
            Full Name *
          </span>
          <input
            type="text"
            value={fullName}
            onChange={(e) => {
              setFullName(e.target.value);
              if (error) setError(null);
            }}
            className="mt-1 h-11 w-full rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] px-3 text-[13.5px] text-[#302421] focus:border-[#E63E32] focus:bg-white focus:outline-none"
          />
        </label>

        <label className="block">
          <span className="text-[12px] font-bold text-[#302421]">
            Phone Number
          </span>
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="mt-1 h-11 w-full rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] px-3 text-[13.5px] text-[#302421] focus:border-[#E63E32] focus:bg-white focus:outline-none"
          />
        </label>

        <label className="block">
          <span className="text-[12px] font-bold text-[#302421]">
            Email Address *
          </span>
          <input
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (error) setError(null);
            }}
            className="mt-1 h-11 w-full rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] px-3 text-[13.5px] text-[#302421] focus:border-[#E63E32] focus:bg-white focus:outline-none"
          />
        </label>

        {isTech && (
          <>
            <label className="block">
              <span className="text-[12px] font-bold text-[#302421]">
                Base Inspection Fee (Rp)
              </span>
              <input
                type="number"
                min={15000}
                step={5000}
                value={fee}
                onChange={(e) => setFee(e.target.value)}
                className="mt-1 h-11 w-full rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] px-3 text-[13.5px] font-bold text-[#302421] focus:border-[#E63E32] focus:bg-white focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="text-[12px] font-bold text-[#302421]">
                Short Bio
              </span>
              <textarea
                rows={2}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="mt-1 w-full resize-none rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] p-3 text-[13px] text-[#302421] focus:border-[#E63E32] focus:bg-white focus:outline-none"
              />
            </label>
          </>
        )}

        {error && (
          <p className="text-[12px] font-semibold text-[#B91C1C]">{error}</p>
        )}
      </div>
    </ModalShell>
  );
}

function VerificationStandardModal({ onClose }: { onClose: () => void }) {
  const layers = [
    {
      icon: UserCheck,
      title: "1. Government KTP Identity Match",
      desc: "Every technician verifies their national ID (KTP) and live selfie before appearing on Depok neighborhood maps.",
    },
    {
      icon: Award,
      title: "2. Hands-On Skill & Portfolio Vetting",
      desc: "Technicians pass trade checks (AC, plumbing, electrical) and submit documented past repair photos.",
    },
    {
      icon: BadgeCheck,
      title: "3. Closed-Loop Real Reviews",
      desc: "Reviews can only be submitted after an Escrow-protected booking finishes, eliminating fake or paid ratings.",
    },
  ];

  return (
    <ModalShell
      title="ToolMate Verification Standard"
      subtitle="3 layers of safety before anyone visits your home"
      onClose={onClose}
      footer={
        <button
          type="button"
          onClick={onClose}
          className="flex h-12 w-full items-center justify-center rounded-xl bg-[#E63E32] font-display text-[14px] font-bold text-white"
        >
          Got it
        </button>
      }
    >
      <div className="space-y-3 text-left">
        {layers.map((layer) => {
          const Icon = layer.icon;
          return (
            <div
              key={layer.title}
              className="flex items-start gap-3 rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] p-3.5"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#F0FDF4] text-[#15803D]">
                <Icon size={17} strokeWidth={1.75} />
              </span>
              <div className="min-w-0">
                <h3 className="font-display text-[13.5px] font-bold text-[#302421]">
                  {layer.title}
                </h3>
                <p className="mt-0.5 text-[12px] leading-relaxed text-[#6B625E]">
                  {layer.desc}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </ModalShell>
  );
}

function EscrowHowItWorksModal({ onClose }: { onClose: () => void }) {
  const steps = [
    {
      num: "1",
      title: "Flat Rp 35,000 inspection fee held safely",
      desc: "Your booking deposit is protected in ToolMate Escrow—not transferred directly before service.",
    },
    {
      num: "2",
      title: "Approve itemized quote before repair starts",
      desc: "Review parts & labor upfront against Handy's reference estimate. Decline with zero repair obligation.",
    },
    {
      num: "3",
      title: "Remaining balance held until done",
      desc: "After approving the quote, remaining funds remain locked safely in Escrow while work happens.",
    },
    {
      num: "4",
      title: "48-hour confirmation window or instant dispute hold",
      desc: "Confirm when the repair works properly, or report an issue to pause technician payout immediately.",
    },
  ];

  return (
    <ModalShell
      title="How ToolMate Escrow Works"
      subtitle="Zero surprise fees • Protected from visit to warranty"
      badge={
        <span className="inline-flex items-center gap-1 rounded-md bg-[#F0FDF4] px-2 py-0.5 text-[10.5px] font-bold text-[#15803D]">
          <ShieldCheck size={12} strokeWidth={1.65} className="shrink-0" />
          Protected
        </span>
      }
      onClose={onClose}
      footer={
        <button
          type="button"
          onClick={onClose}
          className="flex h-12 w-full items-center justify-center rounded-xl bg-[#302421] font-display text-[14px] font-bold text-white"
        >
          Close
        </button>
      }
    >
      <div className="space-y-3 text-left">
        {steps.map((step, idx) => (
          <div key={step.num} className="flex gap-3">
            <div className="flex flex-col items-center">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#15803D] text-center font-display text-[12px] font-extrabold text-white">
                {step.num}
              </span>
              {idx < steps.length - 1 && (
                <span className="my-1 h-full w-0.5 bg-[#DCFCE7]" />
              )}
            </div>
            <div className="pb-2">
              <h3 className="font-display text-[13.5px] font-bold text-[#302421]">
                {step.title}
              </h3>
              <p className="mt-0.5 text-[12px] leading-relaxed text-[#6B625E]">
                {step.desc}
              </p>
            </div>
          </div>
        ))}
      </div>
    </ModalShell>
  );
}

function PaymentPayoutModal({ onClose }: { onClose: () => void }) {
  const {
    activeRole,
    paymentMethod,
    setPaymentMethod,
    payoutAccounts,
    setPrimaryPayoutAccount,
    addSimulatedPayoutAccount,
    pendingPayout,
  } = useDemoApp();
  const isTech = activeRole === "technician";
  const [adding, setAdding] = useState(false);
  const [bankName, setBankName] = useState("Bank Mandiri");
  const [last4, setLast4] = useState("9124");

  function handleAddAccount(e: React.FormEvent) {
    e.preventDefault();
    if (!bankName.trim() || last4.replace(/\D/g, "").length < 4) return;
    addSimulatedPayoutAccount(bankName, last4);
    setAdding(false);
  }

  return (
    <ModalShell
      title={isTech ? "Payout Accounts" : "Payment Method"}
      subtitle={
        isTech
          ? `Pending balance: ${formatRupiah(pendingPayout)}`
          : "Choose your default checkout option"
      }
      badge={
        <span className="inline-flex items-center gap-1 rounded-md border border-[#D97706] bg-[#FEF3C7] px-2 py-0.5 text-[10.5px] font-bold text-[#B45309]">
          <FlaskConical size={11} strokeWidth={1.65} className="shrink-0" />
          Sandbox Mode
        </span>
      }
      onClose={onClose}
      footer={
        <button
          type="button"
          onClick={onClose}
          className="flex h-12 w-full items-center justify-center rounded-xl bg-[#E63E32] font-display text-[14px] font-bold text-white"
        >
          Done
        </button>
      }
    >
      {isTech ? (
        <div className="space-y-3 text-left">
          <div className="space-y-2">
            {payoutAccounts.map((acc) => (
              <div
                key={acc.id}
                className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 ${
                  acc.isPrimary
                    ? "border-[#15803D] bg-[#F0FDF4]"
                    : "border-[#E6E1DE] bg-[#F6F6F6]"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E6E1DE] bg-white text-[#302421]">
                    <Building2 size={16} strokeWidth={1.75} />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate font-display text-[13.5px] font-bold text-[#302421]">
                        {acc.bankName} {acc.maskedNumber}
                      </span>
                      {acc.isPrimary && (
                        <span className="rounded-md bg-[#15803D] px-1.5 py-0.5 text-[10px] font-bold text-white">
                          Primary
                        </span>
                      )}
                    </div>
                    <p className="text-[11.5px] text-[#6B625E]">
                      Account holder: {acc.holderName}
                    </p>
                  </div>
                </div>
                {!acc.isPrimary && (
                  <button
                    type="button"
                    onClick={() => setPrimaryPayoutAccount(acc.id)}
                    className="h-9 shrink-0 rounded-[10px] border border-[#302421] bg-white px-2.5 text-[11.5px] font-bold text-[#302421] transition-colors hover:bg-[#FAF8F7]"
                  >
                    Set Primary
                  </button>
                )}
              </div>
            ))}
          </div>

          {adding ? (
            <form
              onSubmit={handleAddAccount}
              className="space-y-2.5 rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] p-3.5"
            >
              <div className="text-[12px] font-bold text-[#302421]">
                Add Simulated Payout Account
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  placeholder="Bank / E-Wallet"
                  className="h-10 rounded-[10px] border border-[#E6E1DE] bg-white px-2.5 text-[12.5px] text-[#302421] focus:border-[#E63E32] focus:outline-none"
                />
                <input
                  type="text"
                  maxLength={4}
                  value={last4}
                  onChange={(e) =>
                    setLast4(e.target.value.replace(/\D/g, "").slice(0, 4))
                  }
                  placeholder="Last 4 digits"
                  className="h-10 rounded-[10px] border border-[#E6E1DE] bg-white px-2.5 text-[12.5px] text-[#302421] focus:border-[#E63E32] focus:outline-none"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setAdding(false)}
                  className="h-9 flex-1 rounded-[10px] border border-[#E6E1DE] bg-white text-[12px] font-bold text-[#6B625E]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 flex-1 rounded-[10px] bg-[#E63E32] text-[12px] font-bold text-white"
                >
                  Add &amp; Set Primary
                </button>
              </div>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setAdding(true)}
              className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#E6E1DE] bg-[#F6F6F6] text-[12.5px] font-bold text-[#302421] transition-colors hover:bg-[#FAF8F7]"
            >
              <Plus size={14} strokeWidth={1.65} className="shrink-0" />
              <span>Add Simulated Account</span>
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-2.5 text-left">
          {[
            {
              id: "qris" as const,
              title: "QRIS Instant",
              desc: "GoPay, OVO, Dana, ShopeePay, or m-Banking",
              icon: QrCode,
            },
            {
              id: "ewallet_va" as const,
              title: "Virtual Account",
              desc: "BCA, Mandiri, BNI, BRI · Protected in Escrow",
              icon: Building2,
            },
          ].map((opt) => {
            const Icon = opt.icon;
            const active = paymentMethod === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setPaymentMethod(opt.id)}
                className={`flex w-full items-center gap-3 rounded-xl bg-white p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-[#E63E32] ${
                  active
                    ? "border-[1.5px] border-[#E63E32]"
                    : "border border-[#E6E1DE] hover:bg-[#FAF8F7]"
                }`}
              >
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                    active
                      ? "bg-[#FEECEB] text-[#E63E32]"
                      : "bg-[#F6F6F6] text-[#302421]"
                  }`}
                >
                  <Icon size={16} strokeWidth={1.75} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="font-display text-[13.5px] font-bold text-[#302421]">
                    {opt.title}
                  </div>
                  <p className="mt-0.5 text-[11.5px] text-[#6B625E]">
                    {opt.desc}
                  </p>
                </div>
                <span
                  className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                    active ? "border-[#E63E32]" : "border-[#E6E1DE]"
                  }`}
                >
                  {active && (
                    <span className="h-2 w-2 rounded-full bg-[#E63E32]" />
                  )}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </ModalShell>
  );
}

function PreferencesModal({ onClose }: { onClose: () => void }) {
  const { preferences, updatePreferences } = useDemoApp();

  return (
    <ModalShell
      title="Preferences & Notifications"
      subtitle="Live controls synced across your ToolMate workspace"
      onClose={onClose}
      footer={
        <button
          type="button"
          onClick={onClose}
          className="flex h-12 w-full items-center justify-center rounded-xl bg-[#E63E32] font-display text-[14px] font-bold text-white"
        >
          Done
        </button>
      }
    >
      <div className="space-y-2.5 text-left">
        <ToggleRow
          label="Order & Quote Alerts"
          description="Show unread badges and live alerts for bookings, quotes, and Escrow updates."
          checked={preferences.orderAlerts}
          onChange={(orderAlerts) => updatePreferences({ orderAlerts })}
        />

        <ToggleRow
          label="Show Floating Handy Assistant"
          description="Display the quick Ask Handy mascot button across homeowner & tech pages."
          checked={preferences.showFloatingHandy}
          onChange={(showFloatingHandy) =>
            updatePreferences({ showFloatingHandy })
          }
        />

        <ToggleRow
          label="Subtle UI Animations"
          description="Enable crisp sheet transitions (disable for strict reduced motion)."
          checked={preferences.subtleAnimations}
          onChange={(subtleAnimations) =>
            updatePreferences({ subtleAnimations })
          }
        />

        <div className="rounded-xl border border-[#E6E1DE] bg-white px-3.5 py-3 hidden md:block">
          <DisplayModeInlineToggle
            label="Display Mode"
            description="Laptop vs. Mobile Preview"
            compact
          />
        </div>
      </div>

      <div className="mt-3 flex items-center gap-2 rounded-xl bg-[#F6F6F6] px-3 py-2 text-left text-[11.5px] text-[#6B625E]">
        <Bell size={13} strokeWidth={1.65} className="shrink-0 text-[#E63E32]" />
        <span>Changes save automatically to this device.</span>
      </div>
    </ModalShell>
  );
}

function HelpSafetyModal({ onClose }: { onClose: () => void }) {
  const { setQuickChatOpen } = useDemoApp();
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <ModalShell
      title="Help & Safety Center"
      subtitle="Answers on Escrow, cancellations & home safety"
      onClose={onClose}
      footer={
        <button
          type="button"
          onClick={() => {
            onClose();
            setQuickChatOpen(true);
          }}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#E63E32] font-display text-[14px] font-bold text-white"
        >
          <MessageSquare size={16} strokeWidth={1.75} className="shrink-0" />
          <span>Chat with Handy</span>
        </button>
      }
    >
      <div className="rounded-xl border border-[#B91C1C] bg-[#FEF3C7] p-3.5 text-left">
        <div className="flex items-start gap-2.5">
          <AlertTriangle
            size={17}
            strokeWidth={1.75}
            className="mt-0.5 shrink-0 text-[#D97706]"
          />
          <div>
            <div className="font-display text-[13px] font-extrabold text-[#991B1B]">
              Electrical emergency? Turn off your MCB breaker first
            </div>
            <p className="mt-0.5 text-[11.5px] leading-snug text-[#78350F]">
              Keep away from pooled water near wall sockets or sparks until a
              verified technician inspects the circuit.
            </p>
          </div>
        </div>
      </div>

      <div className="mt-3 space-y-2 text-left">
        {FAQ_ITEMS.map((item, idx) => {
          const isOpen = openIdx === idx;
          return (
            <div
              key={item.q}
              className="overflow-hidden rounded-xl border border-[#E6E1DE] bg-[#F6F6F6]"
            >
              <button
                type="button"
                onClick={() => setOpenIdx(isOpen ? null : idx)}
                className="flex w-full items-center justify-between gap-2 px-3.5 py-3 text-left transition-colors hover:bg-[#FAF8F7]"
              >
                <span className="flex items-center gap-2 font-display text-[13px] font-bold text-[#302421]">
                  <HelpCircle
                    size={14}
                    strokeWidth={1.65}
                    className="shrink-0 text-[#E63E32]"
                  />
                  <span>{item.q}</span>
                </span>
                <ChevronDown
                  size={15}
                  strokeWidth={1.75}
                  className={`shrink-0 text-[#6B625E] transition-transform ${
                    isOpen ? "rotate-180" : ""
                  }`}
                />
              </button>
              {isOpen && (
                <div className="border-t border-[#EFECE9] bg-white px-3.5 py-2.5 text-[12px] leading-relaxed text-[#6B625E]">
                  {item.a}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </ModalShell>
  );
}

function ResetConfirmModal({
  onClose,
  onConfirm,
}: {
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <ModalShell
      title="Reset Demo Data?"
      subtitle="Restore fresh hackathon demo defaults"
      onClose={onClose}
      footer={
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="h-12 flex-1 rounded-xl border border-[#E6E1DE] bg-white font-display text-[13.5px] font-bold text-[#6B625E] transition-colors hover:bg-[#FAF8F7]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="h-12 flex-[1.4] rounded-xl bg-[#E63E32] font-display text-[14px] font-bold text-white"
          >
            Reset Everything
          </button>
        </div>
      }
    >
      <div className="flex items-start gap-3 rounded-xl border border-[#E6E1DE] bg-[#F6F6F6] p-3.5 text-left">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#FEECEB] text-[#E63E32]">
          <RotateCcw size={16} strokeWidth={1.75} />
        </span>
        <p className="text-[12.5px] leading-relaxed text-[#6B625E]">
          This resets booking progress, itemized quotes, dispute status,
          reviews, schedules, profile edits, and notifications back to the
          clean starting state.
        </p>
      </div>
    </ModalShell>
  );
}
