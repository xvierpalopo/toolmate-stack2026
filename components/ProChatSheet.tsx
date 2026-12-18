"use client";

import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { usePathname } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  ImagePlus,
  Info,
  Lock,
  Send,
  ShieldCheck,
  Star,
  Wrench,
} from "lucide-react";
import { FloatingBottomSheet } from "@/components/FloatingBottomSheet";
import { VoiceMicButton } from "@/components/VoiceMicButton";
import { useDemoApp } from "@/components/DemoAppProvider";
import { useLanguage } from "@/components/LanguageProvider";
import {
  ONLINE_CONSULT_QUICK_CHIPS,
  buildSeniorProWelcome,
} from "@/lib/consultSafety";
import { extractBookingHazardFlag } from "@/lib/consultDefaults";
import { bi, intlTag, type BilingualText, type Locale } from "@/lib/i18n";
import { localizeMessage, resolveText } from "@/lib/demoLocalization";
import { isSafeChatPhotoUrl } from "@/lib/imageValidation";
import type {
  BookingChatMessage,
  BookingStatus,
  ChatMode,
  HandyTriageResult,
  OrderChatMessage,
} from "@/types/database";

const ORDER_CHAT_LOCAL_PREFIX = "toolmate_order_chat_v1_";
const ORDER_CHAT_SEEN_EVENT = "toolmate:order-chat-seen";

export const ORDER_CHAT_ACTIVE_STATUSES: ReadonlySet<BookingStatus> = new Set([
  "ACCEPTED",
  "QUOTE_SENT",
  "IN_PROGRESS",
  "DECLINED_PENDING_REPORT",
  "HANDOVER_REVIEW",
  "PENDING_CONFIRMATION",
  "DISPUTED",
  "UNDER_CS_REVIEW",
]);

const TERMINAL_CHAT_STATUSES: ReadonlySet<BookingStatus> = new Set([
  "COMPLETED",
  "HANDOVER_COMPLETED",
  "REFUNDED",
  "CANCELLED",
]);

const HONORIFIC_PREFIXES = new Set([
  "pak",
  "bu",
  "ibu",
  "mas",
  "mbak",
  "bang",
  "kang",
]);

export function canOpenOrderChatForStatus(
  status?: BookingStatus | null
): boolean {
  return Boolean(status && ORDER_CHAT_ACTIVE_STATUSES.has(status));
}

export function getChatShortName(
  fullName?: string | null,
  fallback = "Pro"
): string {
  const parts = (fullName || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return fallback;
  if (
    parts.length >= 2 &&
    HONORIFIC_PREFIXES.has(parts[0].toLowerCase())
  ) {
    return `${parts[0]} ${parts[1]}`;
  }
  return parts[0];
}

function getSeenStorageKey(
  bookingId: string,
  role: "homeowner" | "technician"
): string {
  return `${ORDER_CHAT_LOCAL_PREFIX}seen_${bookingId}_${role}`;
}

export function markOrderChatSeen(
  bookingId: string,
  role: "homeowner" | "technician"
): void {
  if (typeof window === "undefined" || !bookingId) return;
  try {
    window.localStorage.setItem(
      getSeenStorageKey(bookingId, role),
      String(Date.now())
    );
  } catch {
    // Ignore storage errors
  }
  window.dispatchEvent(new Event(ORDER_CHAT_SEEN_EVENT));
}

function subscribeChatSeen(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => callback();
  window.addEventListener("storage", handler);
  window.addEventListener(ORDER_CHAT_SEEN_EVENT, handler);
  return () => {
    window.removeEventListener("storage", handler);
    window.removeEventListener(ORDER_CHAT_SEEN_EVENT, handler);
  };
}

export function useOrderChatUnreadCount(
  bookingId: string | null | undefined,
  role: "homeowner" | "technician",
  orderChat?: readonly unknown[] | null
): number {
  const seenSnapshot = useSyncExternalStore(
    subscribeChatSeen,
    () => {
      if (typeof window === "undefined" || !bookingId) return "0";
      try {
        return (
          window.localStorage.getItem(getSeenStorageKey(bookingId, role)) || "0"
        );
      } catch {
        return "0";
      }
    },
    () => "0"
  );

  if (!bookingId || !Array.isArray(orderChat) || orderChat.length === 0) {
    return 0;
  }

  const lastSeenMs = Number(seenSnapshot) || 0;
  const allowedSupportChannel =
    role === "technician" ? "support_technician" : "support_homeowner";

  let count = 0;
  for (const raw of orderChat) {
    if (!raw || typeof raw !== "object") continue;
    const item = raw as Record<string, unknown>;
    const ch =
      item.channel === "support_homeowner" ||
      item.channel === "support_technician"
        ? item.channel
        : "order";
    if (ch !== "order" && ch !== allowedSupportChannel) continue;
    const sender = String(item.sender_role ?? "");
    if (sender === role) continue;
    const createdMs = Date.parse(String(item.created_at ?? ""));
    if (!Number.isFinite(createdMs) || createdMs > lastSeenMs) {
      count += 1;
    }
  }
  return count;
}

type OrderChatApiChannel = "order" | "support_homeowner" | "support_technician";

function getChannelCacheKey(
  bookingId: string,
  channel: OrderChatApiChannel
): string {
  return channel === "order" ? bookingId : `${bookingId}_${channel}`;
}

function readLocalOrderChat(
  bookingId: string,
  channel: OrderChatApiChannel = "order"
): BookingChatMessage[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(
      `${ORDER_CHAT_LOCAL_PREFIX}${getChannelCacheKey(bookingId, channel)}`
    );
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as BookingChatMessage[]) : [];
  } catch {
    return [];
  }
}

function saveLocalOrderChat(
  bookingId: string,
  messages: BookingChatMessage[],
  channel: OrderChatApiChannel = "order"
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      `${ORDER_CHAT_LOCAL_PREFIX}${getChannelCacheKey(bookingId, channel)}`,
      JSON.stringify(messages.slice(-80))
    );
  } catch {
    // Ignore quota errors
  }
}

function normalizeOrderChatPayload(
  raw: OrderChatMessage[] | BookingChatMessage[] | undefined,
  bookingId: string
): BookingChatMessage[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item) => {
    const asOrder = item as Partial<OrderChatMessage> &
      Partial<BookingChatMessage> & { image_url?: string | null };
    const text =
      typeof asOrder.message === "string"
        ? asOrder.message
        : typeof asOrder.content === "string"
          ? asOrder.content
          : "";
    const imgUrl =
      typeof asOrder.image_url === "string" && asOrder.image_url.trim()
        ? asOrder.image_url.trim()
        : typeof asOrder.photo_url === "string" && asOrder.photo_url.trim()
          ? asOrder.photo_url.trim()
          : null;
    const content =
      imgUrl && !text.startsWith("[photo:")
        ? text
          ? `[photo:${imgUrl}]\n${text}`
          : `[photo:${imgUrl}]`
        : text;
    return {
      id: asOrder.id || `msg-${Date.now()}`,
      booking_id: asOrder.booking_id ?? bookingId,
      session_key: asOrder.session_key || `booking:${bookingId}`,
      mode: "pre_arrival",
      sender_role: asOrder.sender_role || "homeowner",
      sender_name: asOrder.sender_name || "Participant",
      content,
      is_quick_chip: Boolean(asOrder.is_quick_chip),
      created_at: asOrder.created_at || new Date().toISOString(),
    };
  });
}

function mergeChatLists(
  a: BookingChatMessage[],
  b: BookingChatMessage[]
): BookingChatMessage[] {
  const seen = new Set<string>();
  const out: BookingChatMessage[] = [];
  for (const m of [...a, ...b]) {
    const key = `${m.sender_role}|${m.content}|${m.created_at.slice(0, 19)}`;
    if (seen.has(m.id) || seen.has(key)) continue;
    seen.add(m.id);
    seen.add(key);
    out.push(m);
  }
  return out.sort(
    (x, y) => Date.parse(x.created_at) - Date.parse(y.created_at)
  );
}

interface ProChatSheetProps {
  open: boolean;
  onClose: () => void;
  mode: ChatMode;
  bookingId?: string | null;
  sessionId?: string;
  peerName: string;
  peerSubtitle?: string;
  readOnly?: boolean;
  isHighRisk?: boolean;
  quickChips?: readonly string[];
  triageContext?: HandyTriageResult;
  initialChannel?: "order" | "support";
  bookingStatus?: BookingStatus | null;
  hasHazardFlag?: boolean;
  onConsultSolved?: (rating: number) => void;
  onConsultEscalateToTech?: () => void;
}

function getReadOnlyNotice(
  status: BookingStatus | null,
  isSupportTab: boolean
): BilingualText {
  if (isSupportTab) {
    switch (status) {
      case "REFUNDED":
        return bi(
          "Admin Support chat is closed because this booking was refunded.",
          "Chat tim bantuan ditutup karena dana pesanan ini sudah dikembalikan."
        );
      case "CANCELLED":
        return bi(
          "Admin Support chat is closed because this booking was cancelled.",
          "Chat tim bantuan ditutup karena pesanan ini dibatalkan."
        );
      case "HANDOVER_COMPLETED":
        return bi(
          "Admin Support chat is closed because diagnostic handover is complete.",
          "Chat tim bantuan ditutup karena laporan pemeriksaan sudah selesai."
        );
      case "COMPLETED":
        return bi(
          "Admin Support chat is closed for completed bookings.",
          "Chat tim bantuan ditutup untuk pesanan yang sudah selesai."
        );
      default:
        return bi(
          "Admin Support chat is currently read-only.",
          "Chat tim bantuan saat ini hanya bisa dibaca."
        );
    }
  }
  switch (status) {
    case "UNDER_CS_REVIEW":
      return bi(
        "Direct order chat is paused during ToolMate Support review. Switch to Admin Support above to message our team.",
        "Chat pesanan dijeda selama ditinjau tim bantuan ToolMate. Pindah ke tab Tim Bantuan di atas untuk menghubungi kami."
      );
    case "REFUNDED":
      return bi(
        "Order chat is closed because this booking was refunded.",
        "Chat pesanan ditutup karena dana pesanan ini sudah dikembalikan."
      );
    case "CANCELLED":
      return bi(
        "Order chat is closed because this booking was cancelled.",
        "Chat pesanan ditutup karena pesanan ini dibatalkan."
      );
    case "HANDOVER_COMPLETED":
      return bi(
        "Order chat is closed because diagnostic handover is complete.",
        "Chat pesanan ditutup karena laporan pemeriksaan sudah selesai."
      );
    case "COMPLETED":
      return bi(
        "Order chat is closed for completed bookings.",
        "Chat pesanan ditutup untuk pesanan yang sudah selesai."
      );
    default:
      return bi(
        "This order chat is currently read-only.",
        "Chat pesanan ini saat ini hanya bisa dibaca."
      );
  }
}

function formatMessageTime(locale: Locale, iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString(intlTag(locale), {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export function ProChatSheet({
  open,
  onClose,
  mode,
  bookingId,
  sessionId,
  peerName,
  peerSubtitle,
  readOnly = false,
  isHighRisk = false,
  quickChips,
  triageContext,
  initialChannel = "order",
  bookingStatus,
  hasHazardFlag = false,
  onConsultSolved,
  onConsultEscalateToTech,
}: ProChatSheetProps) {
  const pathname = usePathname();
  const { t, tr, locale } = useLanguage();
  const {
    activeRole,
    homeownerProfile,
    technicianProfile,
    liveBooking,
    authFetch,
    registerBlockingOverlay,
  } = useDemoApp();

  const [messages, setMessages] = useState<BookingChatMessage[]>([]);
  const [consultServerReadOnly, setConsultServerReadOnly] = useState(false);
  const [serverReadOnlyByChannel, setServerReadOnlyByChannel] = useState<
    Partial<Record<OrderChatApiChannel, boolean>>
  >({});
  const [serverStatus, setServerStatus] = useState<BookingStatus | null>(null);
  const [serverHasHazard, setServerHasHazard] = useState(false);
  const [activeTab, setActiveTab] = useState<"order" | "support">("order");
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | BilingualText | null>(
    null
  );
  const [ratingMode, setRatingMode] = useState(false);
  const [consultRating, setConsultRating] = useState(5);
  const [solvedDone, setSolvedDone] = useState(false);

  const sendingRef = useRef(false);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const openedContextRef = useRef<{ pathname: string; role: string } | null>(
    null
  );

  // Register as non-Midtrans overlay so Demo pill drops below ProChatSheet on payment routes
  useEffect(() => {
    if (!open) return;
    return registerBlockingOverlay();
  }, [open, registerBlockingOverlay]);

  const resolvedStatus: BookingStatus | null =
    bookingStatus ??
    serverStatus ??
    (liveBooking?.id && liveBooking.id === bookingId ? liveBooking.status : null);
  const resolvedHazard = Boolean(
    hasHazardFlag ||
      serverHasHazard ||
      (liveBooking?.id &&
        liveBooking.id === bookingId &&
        extractBookingHazardFlag(liveBooking.issue_report)?.flagged)
  );
  const showAdminSupportTab =
    mode === "pre_arrival" &&
    (resolvedStatus === "DISPUTED" ||
      resolvedStatus === "UNDER_CS_REVIEW" ||
      resolvedHazard);

  // Sync initialChannel when sheet opens
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      if (initialChannel === "support" && showAdminSupportTab) {
        setActiveTab("support");
      } else {
        setActiveTab("order");
      }
    });
    return () => {
      cancelled = true;
    };
  }, [open, initialChannel, showAdminSupportTab]);

  // Chaos teardown: automatically close when route or role changes while open
  useEffect(() => {
    if (!open) {
      openedContextRef.current = null;
      return;
    }
    if (!openedContextRef.current) {
      openedContextRef.current = { pathname, role: activeRole };
      return;
    }
    if (
      openedContextRef.current.pathname !== pathname ||
      openedContextRef.current.role !== activeRole
    ) {
      let cancelled = false;
      Promise.resolve().then(() => {
        if (!cancelled) onClose();
      });
      return () => {
        cancelled = true;
      };
    }
  }, [open, pathname, activeRole, onClose]);

  const effectiveSessionId = sessionId || "consult-session-default";
  const senderRole: "homeowner" | "technician" =
    mode === "online_consult"
      ? "homeowner"
      : activeRole === "technician"
        ? "technician"
        : "homeowner";
  const senderName =
    senderRole === "technician"
      ? technicianProfile.fullName
      : homeownerProfile.fullName;

  const isSupportTab = showAdminSupportTab && activeTab === "support";
  const apiChannel: OrderChatApiChannel = isSupportTab
    ? senderRole === "technician"
      ? "support_technician"
      : "support_homeowner"
    : "order";

  const isTerminalStatus = Boolean(
    resolvedStatus && TERMINAL_CHAT_STATUSES.has(resolvedStatus)
  );
  const isUnderCsReview = resolvedStatus === "UNDER_CS_REVIEW";
  const channelServerReadOnly = Boolean(serverReadOnlyByChannel[apiChannel]);
  const effectiveReadOnly =
    mode === "online_consult"
      ? readOnly || consultServerReadOnly
      : isSupportTab
        ? isTerminalStatus || channelServerReadOnly
        : readOnly ||
          isTerminalStatus ||
          isUnderCsReview ||
          channelServerReadOnly;

  const fetchMessages = useCallback(async () => {
    if (!open) return;
    if (mode === "pre_arrival" && !bookingId) return;

    if (mode === "pre_arrival" && bookingId) {
      markOrderChatSeen(bookingId, senderRole);
      const localCached = readLocalOrderChat(bookingId, apiChannel);
      setMessages(localCached);
      try {
        const res = await authFetch(
          `/api/bookings/chat?bookingId=${encodeURIComponent(bookingId)}&channel=${encodeURIComponent(apiChannel)}&role=${encodeURIComponent(senderRole)}`,
          { cache: "no-store" }
        );
        if (!res.ok) return;
        const json = (await res.json()) as {
          ok?: boolean;
          data?: {
            messages?: OrderChatMessage[];
            read_only?: boolean;
            booking_status?: BookingStatus;
            has_hazard_flag?: boolean;
          };
        };
        if (json.ok && json.data) {
          const serverMsgs = normalizeOrderChatPayload(
            json.data.messages,
            bookingId
          );
          const merged = mergeChatLists(localCached, serverMsgs);
          setMessages(merged);
          saveLocalOrderChat(bookingId, merged, apiChannel);
          markOrderChatSeen(bookingId, senderRole);
          if (typeof json.data.read_only === "boolean") {
            setServerReadOnlyByChannel((prev) => ({
              ...prev,
              [apiChannel]: json.data?.read_only,
            }));
          }
          if (json.data.booking_status) {
            setServerStatus(json.data.booking_status);
          }
          if (typeof json.data.has_hazard_flag === "boolean") {
            setServerHasHazard(json.data.has_hazard_flag);
          }
        }
      } catch {
        // Keep local cached order chat messages on transient network errors
      }
      return;
    }

    const query = `mode=online_consult&sessionId=${encodeURIComponent(effectiveSessionId)}`;

    try {
      const res = await authFetch(`/api/chat?${query}`, { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as {
        ok?: boolean;
        data?: {
          messages?: BookingChatMessage[];
          read_only?: boolean;
        };
      };
      if (json.ok && json.data) {
        if (Array.isArray(json.data.messages)) {
          setMessages(json.data.messages);
        }
        if (typeof json.data.read_only === "boolean") {
          setConsultServerReadOnly(json.data.read_only);
        }
      }
    } catch {
      // Non-fatal network poll error
    }
  }, [apiChannel, authFetch, bookingId, effectiveSessionId, mode, open, senderRole]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) void fetchMessages();
    });
    if (mode !== "pre_arrival") {
      return () => {
        cancelled = true;
      };
    }
    const timer = window.setInterval(() => {
      if (!cancelled) void fetchMessages();
    }, 3500);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [fetchMessages, mode, open]);

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [open, messages, sending, ratingMode]);

  async function handleSend(text: string, isQuickChip = false) {
    const trimmed = text.trim();
    if (!trimmed || sendingRef.current || effectiveReadOnly) return;
    if (mode === "pre_arrival" && !bookingId) {
      setErrorMsg(
        bi(
          "No active booking found for this chat.",
          "Belum ada pesanan aktif untuk chat ini."
        )
      );
      return;
    }

    sendingRef.current = true;
    setSending(true);
    setErrorMsg(null);
    if (!isQuickChip) setInput("");

    try {
      if (mode === "pre_arrival" && bookingId) {
        const res = await authFetch("/api/bookings/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            booking_id: bookingId,
            channel: apiChannel,
            sender_role: senderRole,
            sender_name: senderName,
            message: trimmed,
            is_quick_chip: isQuickChip,
          }),
        });
        const json = (await res.json().catch(() => null)) as {
          ok?: boolean;
          error?: string;
          data?: {
            messages?: OrderChatMessage[];
          };
        } | null;

        if (!res.ok || !json?.ok) {
          setErrorMsg(
          json?.error ||
            bi("Could not send message right now.", "Pesan belum bisa dikirim sekarang.")
        );
          return;
        }

        const serverMsgs = normalizeOrderChatPayload(
          json.data?.messages,
          bookingId
        );
        const merged = mergeChatLists(
          readLocalOrderChat(bookingId, apiChannel),
          serverMsgs
        );
        setMessages(merged);
        saveLocalOrderChat(bookingId, merged, apiChannel);
        markOrderChatSeen(bookingId, senderRole);
        return;
      }

      const res = await authFetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          session_id: effectiveSessionId,
          sender_role: "homeowner",
          sender_name: homeownerProfile.fullName,
          triage_context: triageContext,
          content: trimmed,
          is_quick_chip: isQuickChip,
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        data?: {
          messages?: BookingChatMessage[];
        };
      } | null;

      if (!res.ok || !json?.ok) {
        setErrorMsg(
          json?.error ||
            bi("Could not send message right now.", "Pesan belum bisa dikirim sekarang.")
        );
        return;
      }

      if (Array.isArray(json.data?.messages)) {
        setMessages(json.data.messages);
      }
    } catch {
      setErrorMsg(
        bi(
          "Connection issue. Please try sending again.",
          "Koneksi terganggu. Silakan kirim ulang."
        )
      );
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  }

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || sendingRef.current || effectiveReadOnly) return;
    if (mode === "pre_arrival" && !bookingId) {
      setErrorMsg(
        bi(
          "No active booking found for this chat.",
          "Belum ada pesanan aktif untuk chat ini."
        )
      );
      return;
    }

    sendingRef.current = true;
    setSending(true);
    setErrorMsg(null);
    const caption = input.trim();
    if (caption) setInput("");

    try {
      const formData = new FormData();
      formData.append("mode", mode);
      formData.append("photo", file);
      if (caption) formData.append("content", caption);
      if (mode === "pre_arrival") {
        formData.append("booking_id", bookingId || "");
        formData.append("channel", apiChannel);
        formData.append("sender_role", senderRole);
        formData.append("sender_name", senderName);
      } else {
        formData.append("session_id", effectiveSessionId);
        formData.append("sender_role", "homeowner");
        formData.append("sender_name", homeownerProfile.fullName);
      }

      const endpoint =
        mode === "pre_arrival" ? "/api/bookings/chat" : "/api/chat";
      if (mode === "pre_arrival" && caption) {
        formData.append("message", caption);
      }
      const res = await authFetch(endpoint, {
        method: "POST",
        body: formData,
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        data?: { messages?: OrderChatMessage[] | BookingChatMessage[] };
      } | null;

      if (!res.ok || !json?.ok) {
        setErrorMsg(
          json?.error ||
            bi("Could not upload photo right now.", "Foto belum bisa diunggah sekarang.")
        );
        return;
      }
      if (mode === "pre_arrival" && bookingId) {
        const normalized = normalizeOrderChatPayload(
          json.data?.messages as OrderChatMessage[] | undefined,
          bookingId
        );
        const merged = mergeChatLists(
          readLocalOrderChat(bookingId, apiChannel),
          normalized
        );
        setMessages(merged);
        saveLocalOrderChat(bookingId, merged, apiChannel);
        markOrderChatSeen(bookingId, senderRole);
      } else if (Array.isArray(json.data?.messages)) {
        setMessages(json.data.messages as BookingChatMessage[]);
      }
    } catch {
      setErrorMsg(
        bi(
          "Connection issue. Please try uploading again.",
          "Koneksi terganggu. Silakan unggah ulang."
        )
      );
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  }

  const activeChips =
    mode === "online_consult"
      ? quickChips ?? ONLINE_CONSULT_QUICK_CHIPS
      : isHighRisk && !isSupportTab
        ? quickChips
        : undefined;

  const title =
    mode === "online_consult"
      ? t("service.onlineConsultName")
      : isSupportTab
        ? tr("ToolMate Admin Support", "Tim Bantuan ToolMate")
        : tr(`Chat with ${peerName}`, `Chat dengan ${peerName}`);
  const subtitle =
    peerSubtitle ||
    (mode === "online_consult"
      ? tr(
          "Guided low-risk troubleshooting with a verified specialist",
          "Panduan perbaikan ringan bersama teknisi terverifikasi"
        )
      : isSupportTab
        ? tr(
            "Private mediation thread with ToolMate Support",
            "Percakapan mediasi pribadi dengan tim bantuan ToolMate"
          )
        : tr("Private, protected order chat", "Chat pesanan pribadi dan terlindungi"));
  const statusBadge =
    mode === "online_consult"
      ? `${t("service.onlineConsultName")} · ${t("service.onlineConsultPrice")}`
      : effectiveReadOnly
        ? tr("Read-Only", "Hanya Baca")
        : undefined;

  const welcomeMessage =
    mode === "online_consult"
      ? localizeMessage(locale, buildSeniorProWelcome(triageContext))
      : isSupportTab
        ? tr(
            "This private thread goes straight to ToolMate Support. Share clarifications, photos, or questions here.",
            "Percakapan pribadi ini langsung ke tim bantuan ToolMate. Kirim klarifikasi, foto, atau pertanyaan di sini."
          )
        : senderRole === "technician"
          ? tr(
              `Send your arrival time to ${peerName}, or ask for house landmarks and extra photos.`,
              `Kabari ${peerName} perkiraan waktu tiba, atau tanyakan patokan rumah dan foto tambahan.`
            )
          : tr(
              `Share house landmarks, access notes, or extra photos with ${peerName}.`,
              `Bagikan patokan rumah, petunjuk akses, atau foto tambahan ke ${peerName}.`
            );

  return (
    <FloatingBottomSheet
      nativeI18n
      open={open}
      onClose={onClose}
      title={title}
      subtitle={subtitle}
      statusBadge={statusBadge}
      ariaLabel={title}
      zIndexClass="z-[72]"
      footer={
        <div className="space-y-2.5">
          {mode === "online_consult" && !solvedDone && (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setRatingMode((v) => !v)}
                className="tm-tactile flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[var(--success-border)] bg-[var(--success-bg)] px-2.5 text-[11.5px] font-bold text-[var(--success-fg)]"
              >
                <CheckCircle2 size={14} strokeWidth={2} className="shrink-0" />
                <span className="truncate">
                  {tr("Problem Solved (DIY)", "Masalah Beres Sendiri")}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onConsultEscalateToTech?.();
                }}
                className="tm-tactile flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-2.5 text-[11.5px] font-bold text-white"
              >
                <Wrench size={14} strokeWidth={2} className="shrink-0" />
                <span className="truncate">
                  {tr("Still Need a Technician", "Tetap Butuh Teknisi")}
                </span>
              </button>
            </div>
          )}

          {effectiveReadOnly ? (
            <div className="flex items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2.5 text-center text-[12px] font-semibold text-[var(--text-secondary)]">
              <Lock size={13} strokeWidth={1.85} className="shrink-0" />
              <span>
                {resolveText(locale, getReadOnlyNotice(resolvedStatus, isSupportTab))}
              </span>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSend(input, false);
              }}
              className="flex items-center gap-1.5"
            >
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => void handlePhotoUpload(e)}
                className="hidden"
              />
              <button
                type="button"
                disabled={sending}
                onClick={() => photoInputRef.current?.click()}
                aria-label={tr("Attach photo", "Lampirkan foto")}
                title={tr("Attach photo", "Lampirkan foto")}
                data-testid="chat-photo-attach-btn"
                className="tm-tactile flex h-11 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] disabled:opacity-50"
              >
                <ImagePlus size={17} strokeWidth={1.8} />
              </button>
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                maxLength={500}
                placeholder={
                  mode === "online_consult"
                    ? tr("Describe what you see...", "Ceritakan yang Anda lihat...")
                    : isSupportTab
                      ? tr("Message ToolMate Support...", "Pesan ke tim bantuan ToolMate...")
                      : tr(`Message ${peerName}...`, `Pesan ke ${peerName}...`)
                }
                className="h-11 min-w-0 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-primary)] focus:bg-[var(--bg-card)] focus:outline-none"
              />
              <VoiceMicButton
                value={input}
                onChange={setInput}
                disabled={sending}
                size="md"
                ariaLabel={tr("Speak chat message", "Ucapkan pesan chat")}
              />
              <button
                type="submit"
                disabled={!input.trim() || sending}
                aria-label={tr("Send message", "Kirim pesan")}
                className="tm-tactile flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-primary)] text-white disabled:opacity-50"
              >
                <Send size={16} strokeWidth={1.85} />
              </button>
            </form>
          )}
        </div>
      }
    >
      <div className="space-y-3" data-i18n-native="true">
        {showAdminSupportTab && (
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1">
              <button
                type="button"
                data-testid="chat-tab-order"
                onClick={() => setActiveTab("order")}
                className={`h-9 rounded-lg font-display text-[12px] font-bold transition-colors ${
                  activeTab === "order"
                    ? "bg-[var(--bg-header)] text-white"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                }`}
              >
                {t("proChat.orderChannel")}
              </button>
              <button
                type="button"
                data-testid="chat-tab-support"
                onClick={() => setActiveTab("support")}
                className={`h-9 rounded-lg font-display text-[12px] font-bold transition-colors ${
                  activeTab === "support"
                    ? "bg-[var(--accent-primary)] text-white"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                }`}
              >
                {t("proChat.supportChannel")}
              </button>
            </div>
            {isSupportTab && (
              <div
                data-testid="chat-support-privacy-label"
                className="flex items-center justify-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--text-secondary)]"
              >
                <Lock size={11} strokeWidth={2} className="shrink-0 text-[var(--accent-primary)]" />
                <span>{tr("Only visible to you & Admin", "Hanya terlihat oleh Anda & Admin")}</span>
              </div>
            )}
          </div>
        )}

        {isHighRisk && mode === "pre_arrival" && !isSupportTab && (
          <div className="flex items-start gap-2 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-tint)] p-3 text-left text-[12px] font-semibold text-[var(--text-primary)]">
            <AlertTriangle
              size={15}
              strokeWidth={2}
              className="mt-0.5 shrink-0 text-[var(--accent-primary)]"
            />
            <span>
              {tr(
                "High-risk issue flagged. Confirm breaker shutoff or area clearance before arrival.",
                "Masalah berisiko tinggi. Pastikan MCB sudah dimatikan atau area sudah aman sebelum teknisi tiba."
              )}
            </span>
          </div>
        )}

        {activeChips && activeChips.length > 0 && !effectiveReadOnly && (
          <div className="space-y-1.5">
            <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--text-subtle)]">
              {mode === "pre_arrival"
                ? tr("Quick Safety Messages", "Pesan Cepat Keselamatan")
                : tr("Quick Questions", "Pertanyaan Cepat")}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {activeChips.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  disabled={sending}
                  onClick={() => void handleSend(chip, true)}
                  className="tm-tactile rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-left text-[11.5px] font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent-border)] hover:bg-[var(--accent-tint)] disabled:opacity-50"
                >
                  {localizeMessage(locale, chip)}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Messages Thread */}
        <div
          ref={scrollRef}
          className="max-h-[300px] space-y-2.5 overflow-y-auto overscroll-contain pr-0.5"
        >
          {/* Initial System Hint (distinct from incoming chat bubbles) */}
          {mode === "online_consult" ? (
            <div className="flex justify-start">
              <div className="max-w-[88%] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-left text-[12.5px] leading-relaxed text-[var(--text-primary)]">
                <div className="mb-1 flex items-center gap-1.5 text-[10.5px] font-bold text-[var(--text-secondary)]">
                  <ShieldCheck
                    size={12}
                    strokeWidth={2}
                    className="text-[var(--success-fg)]"
                  />
                  <span>{t("service.onlineConsultName")}</span>
                </div>
                <p>{welcomeMessage}</p>
              </div>
            </div>
          ) : (
            <div
              data-testid="pro-chat-system-hint"
              className="flex items-start gap-2 rounded-xl border border-dashed border-[var(--border-subtle)] bg-transparent px-3.5 py-2.5 text-left text-[11.5px] italic leading-relaxed text-[var(--text-secondary)]"
            >
              <Info size={13} strokeWidth={2} className="mt-0.5 shrink-0" aria-hidden="true" />
              <p>{welcomeMessage}</p>
            </div>
          )}

          {messages.map((msg) => {
            const isAdmin = msg.sender_role === "admin";
            const isMine =
              !isAdmin &&
              (mode === "online_consult"
                ? msg.sender_role === "homeowner"
                : msg.sender_role === senderRole);
            const photoMatch = msg.content.match(
              /^\[photo:([^\]]+)\](?:\n([\s\S]*))?$/
            );
            const rawPhotoUrl = photoMatch ? photoMatch[1].trim() : null;
            const msgPhotoUrl =
              rawPhotoUrl && isSafeChatPhotoUrl(rawPhotoUrl)
                ? rawPhotoUrl
                : null;
            const msgBodyText = photoMatch
              ? (photoMatch[2] || "").trim()
              : msg.content;

            return (
              <div
                key={msg.id}
                className={`flex ${isMine ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[88%] rounded-xl px-3.5 py-2.5 text-left text-[12.5px] leading-relaxed ${
                    isAdmin
                      ? "border border-[var(--accent-border)] bg-[var(--accent-tint)] text-[var(--text-primary)]"
                      : isMine
                        ? "bg-[var(--accent-primary)] text-white"
                        : "border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-primary)]"
                  }`}
                >
                  <div
                    className={`mb-1 flex items-center justify-between gap-2 text-[10px] font-bold ${
                      isAdmin
                        ? "text-[var(--accent-primary)]"
                        : isMine
                          ? "text-white/80"
                          : "text-[var(--text-secondary)]"
                    }`}
                  >
                    <span className="inline-flex items-center gap-1">
                      {isAdmin && <ShieldCheck size={11} strokeWidth={2.2} />}
                      <span>{msg.sender_name}</span>
                    </span>
                    <span>{formatMessageTime(locale, msg.created_at)}</span>
                  </div>
                  {msgPhotoUrl && (
                    <img
                      src={msgPhotoUrl}
                      alt={tr("Chat attachment", "Lampiran chat")}
                      className="mb-1.5 max-h-44 w-full rounded-lg object-cover"
                    />
                  )}
                  {msgBodyText && (
                    <p className="whitespace-pre-wrap break-words">
                      {msgBodyText}
                    </p>
                  )}
                </div>
              </div>
            );
          })}

          {sending && (
            <div className="flex justify-start">
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-[12px] text-[var(--text-secondary)]">
                {tr("Sending message...", "Mengirim pesan...")}
              </div>
            </div>
          )}
        </div>

        {/* Online Consult DIY Solved Rating Panel */}
        {mode === "online_consult" && ratingMode && !solvedDone && (
          <div className="space-y-2.5 rounded-xl border border-[var(--success-border)] bg-[var(--success-bg)] p-3.5 text-left">
            <div className="font-display text-[13.5px] font-extrabold text-[var(--success-fg)]">
              {tr(
                "Glad it's fixed! Rate your Online Tech Consultant",
                "Syukurlah sudah beres! Beri nilai Konsultan Teknis Online Anda"
              )}
            </div>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  aria-label={tr(`Rate ${star} stars`, `Beri ${star} bintang`)}
                  onClick={() => setConsultRating(star)}
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)]"
                >
                  <Star
                    size={16}
                    strokeWidth={1.8}
                    className={
                      star <= consultRating
                        ? "fill-[#F59E0B] text-[#F59E0B]"
                        : "text-[var(--text-subtle)]"
                    }
                  />
                </button>
              ))}
              <span className="ml-1 text-[12px] font-bold text-[var(--text-primary)]">
                {consultRating}.0 / 5.0
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setSolvedDone(true);
                setRatingMode(false);
                onConsultSolved?.(consultRating);
              }}
              className="flex h-10 w-full items-center justify-center rounded-xl bg-[#15803D] px-3 font-display text-[13px] font-bold text-white"
            >
              {tr("Complete DIY Consult", "Selesaikan Konsultasi")}
            </button>
          </div>
        )}

        {mode === "online_consult" && solvedDone && (
          <div className="flex items-center gap-2 rounded-xl border border-[var(--success-border)] bg-[var(--success-bg)] p-3 text-[12.5px] font-bold text-[var(--success-fg)]">
            <CheckCircle2 size={16} strokeWidth={2} />
            <span>
              {tr(
                `DIY Complete · Rated ${consultRating}/5. Glad we could help!`,
                `Beres Sendiri · Nilai ${consultRating}/5. Senang bisa membantu!`
              )}
            </span>
          </div>
        )}

        {errorMsg && (
          <div className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-2 text-[12px] font-semibold text-[var(--danger-title)]">
            {resolveText(locale, errorMsg)}
          </div>
        )}
      </div>
    </FloatingBottomSheet>
  );
}
