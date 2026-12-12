"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  Award,
  BadgeCheck,
  Bell,
  Building2,
  ChevronDown,
  HelpCircle,
  MessageSquare,
  Plus,
  QrCode,
  RotateCcw,
  UserCheck,
} from "lucide-react";
import { FloatingBottomSheet } from "@/components/FloatingBottomSheet";
import { formatRupiah, useDemoApp } from "@/components/DemoAppProvider";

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
    a: "If your technician cancels or does not respond within 15 minutes, 1-Tap Rebook switches you to the next nearest verified pro at no extra fee, or you can cancel for a full refund.",
  },
  {
    q: "When is my Rp 35,000 fee released?",
    a: "Your Rp 35,000 on-site inspection fee stays protected until the pro completes an approved repair (with Rp 35,000 credited toward the total) or submits a Verified Handover Report.",
  },
  {
    q: "What if I decline the quote?",
    a: "You never have to accept a repair quote. If you decline after inspection, the pro must submit a photo and root-cause Verified Handover Report so you keep the findings for any future visit.",
  },
  {
    q: "Is it safe to touch a leaking AC near a socket?",
    a: "Never touch wet walls, plugs, or breakers near electrical outlets. Turn off the room breaker from the main panel if safely reachable and wait for a skill-vetted on-site pro.",
  },
];

function ModalShell({
  title,
  subtitle,
  statusBadge,
  hasUnsavedChanges = false,
  onClose,
  footer,
  children,
}: {
  title: string;
  subtitle?: string;
  statusBadge?: string;
  hasUnsavedChanges?: boolean;
  onClose: () => void;
  footer?:
    | React.ReactNode
    | ((helpers: { requestClose: () => void }) => React.ReactNode);
  children: React.ReactNode;
}) {
  return (
    <FloatingBottomSheet
      open
      onClose={onClose}
      title={title}
      subtitle={subtitle}
      statusBadge={statusBadge}
      hasUnsavedChanges={hasUnsavedChanges}
      footer={footer}
    >
      {children}
    </FloatingBottomSheet>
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
    <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-3 text-left">
      <div className="min-w-0 flex-1">
        <div className="font-display text-[13.5px] font-bold text-[var(--text-primary)]">
          {label}
        </div>
        <p className="mt-0.5 text-[11.5px] leading-snug text-[var(--text-secondary)]">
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
          checked ? "bg-[var(--accent-primary)]" : "bg-[#D6CFCB]"
        }`}
      >
        <span
          className={`h-5 w-5 rounded-full bg-[var(--bg-card)] transition-transform ${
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

  const initialName = isTech
    ? technicianProfile.fullName
    : homeownerProfile.fullName;
  const initialPhone = isTech ? technicianProfile.phone : homeownerProfile.phone;
  const initialEmail = isTech ? technicianProfile.email : homeownerProfile.email;
  const initialFee = String(technicianProfile.baseInspectionFee);
  const initialBio = technicianProfile.bio;

  const [fullName, setFullName] = useState(initialName);
  const [phone, setPhone] = useState(initialPhone);
  const [email, setEmail] = useState(initialEmail);
  const [fee, setFee] = useState(initialFee);
  const [bio, setBio] = useState(initialBio);
  const [error, setError] = useState<string | null>(null);

  const isDirty =
    fullName !== initialName ||
    phone !== initialPhone ||
    email !== initialEmail ||
    (isTech && (fee !== initialFee || bio !== initialBio));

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
      hasUnsavedChanges={isDirty}
      onClose={onClose}
      footer={({ requestClose }) => (
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={requestClose}
            className="h-12 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] font-display text-[13.5px] font-bold text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={saveForm}
            className="h-12 flex-[1.5] rounded-xl bg-[var(--accent-primary)] font-display text-[14px] font-bold text-white"
          >
            Save Changes
          </button>
        </div>
      )}
    >
      <div className="space-y-3 text-left">
        <label className="block">
          <span className="text-[12px] font-bold text-[var(--text-primary)]">
            Full Name *
          </span>
          <input
            type="text"
            value={fullName}
            onChange={(e) => {
              setFullName(e.target.value);
              if (error) setError(null);
            }}
            className="mt-1 h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-[13.5px] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:bg-[var(--bg-card)] focus:outline-none"
          />
        </label>

        <label className="block">
          <span className="text-[12px] font-bold text-[var(--text-primary)]">
            Phone Number
          </span>
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="mt-1 h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-[13.5px] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:bg-[var(--bg-card)] focus:outline-none"
          />
        </label>

        <label className="block">
          <span className="text-[12px] font-bold text-[var(--text-primary)]">
            Email Address *
          </span>
          <input
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (error) setError(null);
            }}
            className="mt-1 h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-[13.5px] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:bg-[var(--bg-card)] focus:outline-none"
          />
        </label>

        {isTech && (
          <>
            <label className="block">
              <span className="text-[12px] font-bold text-[var(--text-primary)]">
                Base Inspection Fee (Rp)
              </span>
              <input
                type="number"
                min={15000}
                step={5000}
                value={fee}
                onChange={(e) => setFee(e.target.value)}
                className="mt-1 h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-[13.5px] font-bold text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:bg-[var(--bg-card)] focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="text-[12px] font-bold text-[var(--text-primary)]">
                Short Bio
              </span>
              <textarea
                rows={2}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="mt-1 w-full resize-none rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-[13px] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:bg-[var(--bg-card)] focus:outline-none"
              />
            </label>
          </>
        )}

        {error && (
          <p className="text-[12px] font-semibold text-[var(--danger-fg)]">{error}</p>
        )}
      </div>
    </ModalShell>
  );
}

function VerificationStandardModal({ onClose }: { onClose: () => void }) {
  const layers = [
    {
      icon: UserCheck,
      title: "1. KTP Legal Identity Check",
      desc: "KTP checks confirm legal identity and live selfie match before listing. Identity verification alone never certifies technical skill.",
    },
    {
      icon: Award,
      title: "2. Trade Skill & Portfolio Vetting",
      desc: "Operations reviewers check trade experience, tool kits, certifications, and community references across AC, plumbing, and electrical work.",
    },
    {
      icon: BadgeCheck,
      title: "3. Verified Handover Reports & Ratings",
      desc: "Ratings and handover reports come only from completed bookings, building a traceable track record over time.",
    },
  ];

  return (
    <ModalShell
      title="ToolMate Verification Standard"
      subtitle="Multi-tier identity, skill, and track-record checks"
      onClose={onClose}
      footer={
        <button
          type="button"
          onClick={onClose}
          className="flex h-12 w-full items-center justify-center rounded-xl bg-[var(--accent-primary)] font-display text-[14px] font-bold text-white"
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
              className="flex items-start gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--success-bg)] text-[var(--success-fg)]">
                <Icon size={17} strokeWidth={1.75} />
              </span>
              <div className="min-w-0">
                <h3 className="font-display text-[13.5px] font-bold text-[var(--text-primary)]">
                  {layer.title}
                </h3>
                <p className="mt-0.5 text-[12px] leading-relaxed text-[var(--text-secondary)]">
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
      desc: "Your booking deposit stays protected until the pro completes work or submits a handover report.",
    },
    {
      num: "2",
      title: "Approve itemized quote before repair starts",
      desc: "Review parts & labor upfront against Handy's reference estimate. Decline with zero repair obligation.",
    },
    {
      num: "3",
      title: "Remaining balance held until done",
      desc: "After approving the quote, remaining funds stay held safely while work happens.",
    },
    {
      num: "4",
      title: "48-hour confirmation window or instant dispute hold",
      desc: "Confirm when the repair works properly, or report an issue to pause technician payout immediately.",
    },
  ];

  return (
    <ModalShell
      title="How Payment Protection Works"
      subtitle="Zero surprise fees · Protected from visit to completion"
      statusBadge="Protected"
      onClose={onClose}
      footer={
        <button
          type="button"
          onClick={onClose}
          className="flex h-12 w-full items-center justify-center rounded-xl bg-[var(--bg-header)] font-display text-[14px] font-bold text-white"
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
                <span className="my-1 h-full w-0.5 bg-[var(--success-bg-strong)]" />
              )}
            </div>
            <div className="pb-2">
              <h3 className="font-display text-[13.5px] font-bold text-[var(--text-primary)]">
                {step.title}
              </h3>
              <p className="mt-0.5 text-[12px] leading-relaxed text-[var(--text-secondary)]">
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
  const [draftMethod, setDraftMethod] = useState(paymentMethod);
  const [adding, setAdding] = useState(false);
  const [bankName, setBankName] = useState("Bank Mandiri");
  const [last4, setLast4] = useState("9124");

  const isDirty = isTech ? adding : draftMethod !== paymentMethod;

  function handleAddAccount(e: React.FormEvent) {
    e.preventDefault();
    if (!bankName.trim() || last4.replace(/\D/g, "").length < 4) return;
    addSimulatedPayoutAccount(bankName, last4);
    setAdding(false);
  }

  return (
    <ModalShell
      title={isTech ? "Payout Accounts" : "Payment & Refunds"}
      subtitle={
        isTech
          ? `Pending balance: ${formatRupiah(pendingPayout)}`
          : "Choose your default checkout option"
      }
      hasUnsavedChanges={isDirty}
      onClose={onClose}
      footer={
        <button
          type="button"
          onClick={() => {
            if (!isTech && draftMethod !== paymentMethod) {
              setPaymentMethod(draftMethod);
            }
            onClose();
          }}
          className="flex h-12 w-full items-center justify-center rounded-xl bg-[var(--accent-primary)] font-display text-[14px] font-bold text-white"
        >
          {isDirty && !isTech ? "Save Changes" : "Done"}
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
                    ? "border-[var(--success-border)] bg-[var(--success-bg)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)]">
                    <Building2 size={16} strokeWidth={1.75} />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate font-display text-[13.5px] font-bold text-[var(--text-primary)]">
                        {acc.bankName} {acc.maskedNumber}
                      </span>
                      {acc.isPrimary && (
                        <span className="rounded-md bg-[#15803D] px-1.5 py-0.5 text-[10px] font-bold text-white">
                          Primary
                        </span>
                      )}
                    </div>
                    <p className="text-[11.5px] text-[var(--text-secondary)]">
                      Account holder: {acc.holderName}
                    </p>
                  </div>
                </div>
                {!acc.isPrimary && (
                  <button
                    type="button"
                    onClick={() => setPrimaryPayoutAccount(acc.id)}
                    className="h-9 shrink-0 rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-card)] px-2.5 text-[11.5px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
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
              className="space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5"
            >
              <div className="text-[12px] font-bold text-[var(--text-primary)]">
                Add Simulated Payout Account
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  placeholder="Bank / E-Wallet"
                  className="h-10 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 text-[12.5px] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                />
                <input
                  type="text"
                  maxLength={4}
                  value={last4}
                  onChange={(e) =>
                    setLast4(e.target.value.replace(/\D/g, "").slice(0, 4))
                  }
                  placeholder="Last 4 digits"
                  className="h-10 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 text-[12.5px] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setAdding(false)}
                  className="h-9 flex-1 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[12px] font-bold text-[var(--text-secondary)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 flex-1 rounded-[10px] bg-[var(--accent-primary)] text-[12px] font-bold text-white"
                >
                  Add &amp; Set Primary
                </button>
              </div>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setAdding(true)}
              className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[12.5px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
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
              desc: "GoPay, OVO, Dana, or m-Banking",
              icon: QrCode,
            },
            {
              id: "ewallet_va" as const,
              title: "Virtual Account",
              desc: "BCA, Mandiri, BNI, or BRI",
              icon: Building2,
            },
          ].map((opt) => {
            const Icon = opt.icon;
            const active = draftMethod === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setDraftMethod(opt.id)}
                className={`flex w-full items-center gap-3 rounded-xl bg-[var(--bg-card)] p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-[#E63E32] ${
                  active
                    ? "border-[1.5px] border-[var(--accent-primary)]"
                    : "border border-[var(--border-subtle)] hover:bg-[var(--bg-subtle)]"
                }`}
              >
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                    active
                      ? "bg-[var(--accent-tint)] text-[var(--accent-primary)]"
                      : "bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                  }`}
                >
                  <Icon size={16} strokeWidth={1.75} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="font-display text-[13.5px] font-bold text-[var(--text-primary)]">
                    {opt.title}
                  </div>
                  <p className="mt-0.5 text-[11.5px] text-[var(--text-secondary)]">
                    {opt.desc}
                  </p>
                </div>
                <span
                  className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                    active ? "border-[var(--accent-primary)]" : "border-[var(--border-subtle)]"
                  }`}
                >
                  {active && (
                    <span className="h-2 w-2 rounded-full bg-[var(--accent-primary)]" />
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
  const [draft, setDraft] = useState(preferences);

  const isDirty =
    draft.orderAlerts !== preferences.orderAlerts ||
    draft.showFloatingHandy !== preferences.showFloatingHandy ||
    draft.subtleAnimations !== preferences.subtleAnimations;

  return (
    <ModalShell
      title="Preferences & Notifications"
      subtitle="Saved on this device for your ToolMate session"
      hasUnsavedChanges={isDirty}
      onClose={onClose}
      footer={
        <button
          type="button"
          onClick={() => {
            if (isDirty) updatePreferences(draft);
            onClose();
          }}
          className="flex h-12 w-full items-center justify-center rounded-xl bg-[var(--accent-primary)] font-display text-[14px] font-bold text-white"
        >
          {isDirty ? "Save Preferences" : "Done"}
        </button>
      }
    >
      <div className="space-y-2.5 text-left">
        <ToggleRow
          label="Order & Quote Alerts"
          description="Show unread badges and live alerts for bookings, quotes, and payment updates."
          checked={draft.orderAlerts}
          onChange={(orderAlerts) =>
            setDraft((prev) => ({ ...prev, orderAlerts }))
          }
        />

        <ToggleRow
          label="Show Floating Handy Assistant"
          description="Show the Ask Handy button across homeowner and technician pages."
          checked={draft.showFloatingHandy}
          onChange={(showFloatingHandy) =>
            setDraft((prev) => ({ ...prev, showFloatingHandy }))
          }
        />

        <ToggleRow
          label="Subtle UI Animations"
          description="Enable smooth transitions (turn off for reduced motion)."
          checked={draft.subtleAnimations}
          onChange={(subtleAnimations) =>
            setDraft((prev) => ({ ...prev, subtleAnimations }))
          }
        />
      </div>

      <div className="mt-3 flex items-center gap-2 rounded-xl bg-[var(--bg-canvas)] px-3 py-2 text-left text-[11.5px] text-[var(--text-secondary)]">
        <Bell size={13} strokeWidth={1.65} className="shrink-0 text-[var(--accent-primary)]" />
        <span>Tap Save Preferences to apply changes on this device.</span>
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
      subtitle="Answers on payment protection, cancellations & home safety"
      onClose={onClose}
      footer={
        <button
          type="button"
          onClick={() => {
            onClose();
            setQuickChatOpen(true);
          }}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] font-display text-[14px] font-bold text-white"
        >
          <MessageSquare size={16} strokeWidth={1.75} className="shrink-0" />
          <span>Chat with Handy</span>
        </button>
      }
    >
      <div className="rounded-xl border border-[var(--danger-border)] bg-[var(--warning-bg)] p-3.5 text-left">
        <div className="flex items-start gap-2.5">
          <AlertTriangle
            size={17}
            strokeWidth={1.75}
            className="mt-0.5 shrink-0 text-[#D97706]"
          />
          <div>
            <div className="font-display text-[13px] font-extrabold text-[var(--danger-title)]">
              Electrical emergency? Turn off your MCB breaker first
            </div>
            <p className="mt-0.5 text-[11.5px] leading-snug text-[var(--warning-title)]">
              Keep away from water near wall sockets or sparks. Call 112, 113,
              or PLN 123 in an emergency, and wait for a skill-vetted on-site
              pro.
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
              className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
            >
              <button
                type="button"
                onClick={() => setOpenIdx(isOpen ? null : idx)}
                className="flex w-full items-center justify-between gap-2 px-3.5 py-3 text-left transition-colors hover:bg-[var(--bg-subtle)]"
              >
                <span className="flex items-center gap-2 font-display text-[13px] font-bold text-[var(--text-primary)]">
                  <HelpCircle
                    size={14}
                    strokeWidth={1.65}
                    className="shrink-0 text-[var(--accent-primary)]"
                  />
                  <span>{item.q}</span>
                </span>
                <ChevronDown
                  size={15}
                  strokeWidth={1.75}
                  className={`shrink-0 text-[var(--text-secondary)] transition-transform ${
                    isOpen ? "rotate-180" : ""
                  }`}
                />
              </button>
              {isOpen && (
                <div className="border-t border-[var(--border-divider)] bg-[var(--bg-card)] px-3.5 py-2.5 text-[12px] leading-relaxed text-[var(--text-secondary)]">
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
      subtitle="Restore clean starting demo state"
      onClose={onClose}
      footer={
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="h-12 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] font-display text-[13.5px] font-bold text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="h-12 flex-[1.4] rounded-xl bg-[var(--accent-primary)] font-display text-[14px] font-bold text-white"
          >
            Reset Everything
          </button>
        </div>
      }
    >
      <div className="flex items-start gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 text-left">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--bg-card)] text-[var(--text-primary)]">
          <RotateCcw size={16} strokeWidth={1.75} />
        </span>
        <p className="text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
          This resets booking progress, itemized quotes, dispute status,
          reviews, schedules, profile edits, and notifications back to the
          clean starting state.
        </p>
      </div>
    </ModalShell>
  );
}
