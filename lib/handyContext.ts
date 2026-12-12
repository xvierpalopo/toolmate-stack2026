import type { TradeCategory, UserRole } from "@/types/database";

export interface HandySuggestedAction {
  label: string;
  href: string;
}

export interface HandyPageContextPayload {
  pathname: string;
  screenName: string;
  activeRole: UserRole;
}

export interface HandyAppSnapshot {
  locationArea: string;
  tradeCategory: TradeCategory;
  issueSummary: string;
  safetyAlert: string | null;
  estimatedMin: number;
  estimatedMax: number;
  technicianName: string;
  selectedSlot: string;
  bookingStage: string;
  completionStatus: string;
  quoteTotal: number;
  quoteRemaining: number;
  isOnline: boolean;
  privacyHideAddress: boolean;
}

export interface HandyPageConfig {
  screenName: string;
  quickQuestions: string[];
  defaultWelcome: string;
}

function formatK(amount: number): string {
  return `${Math.round(Math.max(0, amount) / 1000)}k`;
}

export function getHandyPageConfig({
  pathname,
  activeRole,
  technicianName = "Pak Budi",
  estimatedMin = 150000,
  estimatedMax = 300000,
  completionStatus = "pending_confirm",
}: {
  pathname: string;
  activeRole: UserRole;
  technicianName?: string;
  estimatedMin?: number;
  estimatedMax?: number;
  completionStatus?: string;
}): HandyPageConfig {
  if (pathname === "/home") {
    return {
      screenName: "Home",
      quickQuestions: [
        "How does ToolMate work?",
        "Typical AC leak cost in your area?",
        "How are technicians verified?",
      ],
      defaultWelcome:
        "Need help with a home repair or curious how ToolMate protects your booking? Tap a question below or ask me anything!",
    };
  }

  if (pathname.startsWith("/scan")) {
    return {
      screenName: "Scan & Triage",
      quickQuestions: [
        "How to take a clear repair photo?",
        "What symptoms are urgent?",
        "What if I don't know the cause?",
      ],
      defaultWelcome:
        "Snap or upload a photo of the problem area—I can check electrical or water hazards and estimate fair local costs.",
    };
  }

  if (pathname.startsWith("/diagnosis")) {
    return {
      screenName: "Handy Diagnosis",
      quickQuestions: [
        "Why should I turn off the MCB?",
        `How is Rp ${formatK(estimatedMin)}–${formatK(estimatedMax)} estimated?`,
        "Does the tech see my photo?",
      ],
      defaultWelcome:
        "I prepared your safety check and Pre-Visit Job Brief. Ask me about the electrical warning or local repair pricing!",
    };
  }

  if (pathname.startsWith("/technicians")) {
    return {
      screenName: "Choose Technician",
      quickQuestions: [
        "Why is there a Rp 35,000 fee?",
        "What does KTP Verified mean?",
        "What if my slot isn't available?",
      ],
      defaultWelcome:
        "All technicians shown here are KTP Verified nearby in your area with live 2-hour booking slots and 30-min travel buffers.",
    };
  }

  if (pathname.startsWith("/checkout")) {
    return {
      screenName: "Inspection Payment",
      quickQuestions: [
        "Is real money charged here?",
        "What if the tech declines after I pay?",
        "How is my Rp 35k protected?",
      ],
      defaultWelcome:
        "Demo checkout is active (no real money charged). Your Rp 35,000 inspection fee stays held safely and deducts from an approved repair quote.",
    };
  }

  if (pathname === "/bookings/quote") {
    return {
      screenName: "Quote Approval",
      quickQuestions: [
        "Is this itemized quote fair?",
        "Why is Rp 35,000 deducted?",
        "What happens if I decline the quote?",
      ],
      defaultWelcome:
        "Review each spare part and labor fee here against my local reference range before deciding to approve or decline.",
    };
  }

  if (pathname === "/bookings/fallback") {
    return {
      screenName: "1-Tap Rebook",
      quickQuestions: [
        "Do I have to pay Rp 35,000 again?",
        "Does the replacement pro get my Job Brief?",
        "How fast is 1-Tap Rebook?",
      ],
      defaultWelcome:
        "No need to start over—your Rp 35,000 inspection fee and Job Brief transfer automatically when you tap 1-Tap Rebook.",
    };
  }

  if (pathname === "/bookings/complete") {
    if (completionStatus === "disputed") {
      return {
        screenName: "Issue Under Review",
        quickQuestions: [
          "How long is the payout paused?",
          "What happens during review?",
          "Can I withdraw my report?",
        ],
        defaultWelcome:
          "Your payout is paused safely while your issue report is reviewed. Ask me how resolution or withdrawing works!",
      };
    }

    if (completionStatus === "completed") {
      return {
        screenName: "Completed & Review",
        quickQuestions: [
          "How do Verified Reviews work?",
          "What if an issue appears later?",
          "How to book another repair?",
        ],
        defaultWelcome:
          "Repair complete and payment released! Leave a Verified Review—only real completed bookings can review technicians.",
      };
    }

    return {
      screenName: "Completion Confirmation",
      quickQuestions: [
        "When does payment auto-release?",
        "What if the AC is still leaking?",
        "How do I report an issue?",
      ],
      defaultWelcome:
        "Inspect the completed repair before confirming. Your payment stays protected for 48 hours to confirm or report an issue.",
    };
  }

  if (pathname === "/bookings" || pathname.startsWith("/bookings/tracking")) {
    return {
      screenName: "Live Order Tracking",
      quickQuestions: [
        `What if ${technicianName} doesn't reply in 15m?`,
        "Can the tech see my full address now?",
        "Can I cancel and get a refund?",
      ],
      defaultWelcome: `Waiting on ${technicianName}'s 15-minute response window. Your exact street address stays private until acceptance.`,
    };
  }

  if (pathname === "/profile") {
    return {
      screenName: "Profile & Settings",
      quickQuestions: [
        "How do I switch demo roles?",
        "How does 3-layer verification work?",
        "How is my address kept private?",
      ],
      defaultWelcome:
        "Customize your profile, switch between Homeowner and Technician demo roles, or adjust privacy settings here.",
    };
  }

  if (pathname.startsWith("/tech/jobs")) {
    return {
      screenName: "Technician Dashboard",
      quickQuestions: [
        "What happens if I miss the 15m timer?",
        "Is the Rp 35,000 fee already secured?",
        "When is the customer's address unlocked?",
      ],
      defaultWelcome:
        "You are viewing Incoming Job Requests as a KTP-verified technician. Pre-visit safety alerts and fees are attached upfront.",
    };
  }

  if (
    pathname.startsWith("/tech/active-job") ||
    pathname.startsWith("/tech/quote")
  ) {
    return {
      screenName: "Active Job & Quote",
      quickQuestions: [
        "How is remaining payment calculated?",
        "When should I start the repair?",
        "What if I need extra spare parts?",
      ],
      defaultWelcome:
        "Send a clear itemized quote of spare parts and labor before beginning repairs—the customer's Rp 35,000 fee is auto-deducted.",
    };
  }

  if (pathname.startsWith("/tech/inspection-report")) {
    return {
      screenName: "Inspection Report",
      quickQuestions: [
        "Why is this report required?",
        "When do I receive my Rp 35,000?",
        "What photo should I upload?",
      ],
      defaultWelcome:
        "When a homeowner declines a quote, uploading 1 opened-unit photo and root-cause notes unlocks your Rp 35,000 inspection fee.",
    };
  }

  if (pathname.startsWith("/tech/schedule")) {
    return {
      screenName: "My Schedule",
      quickQuestions: [
        "How does the 30m travel time work?",
        "Can I block slots for offline jobs?",
        "How do I change weekly default hours?",
      ],
      defaultWelcome:
        "Tap any open 2-hour block to reserve it for offline work. ToolMate keeps a 30-minute travel buffer around accepted jobs.",
    };
  }

  return {
    screenName:
      activeRole === "technician" ? "Technician Workspace" : "ToolMate Assistant",
    quickQuestions: [
      "How does ToolMate work?",
      "Typical AC leak cost in your area?",
      "How is my Rp 35k protected?",
    ],
    defaultWelcome:
      "Ask me anything about AC, plumbing, or electrical repairs, local pricing, or how ToolMate protection works.",
  };
}
