import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  BookingChatMessage,
  ChatMode,
  ChatSenderRole,
} from "@/types/database";

type ChatMemoryMap = Map<string, BookingChatMessage[]>;

const globalStore = globalThis as typeof globalThis & {
  __toolmateProChatStore?: ChatMemoryMap;
};

function getMemoryStore(): ChatMemoryMap {
  if (!globalStore.__toolmateProChatStore) {
    globalStore.__toolmateProChatStore = new Map();
  }
  return globalStore.__toolmateProChatStore;
}

export function clearInMemoryChatStore(): void {
  getMemoryStore().clear();
}

function isMissingTableError(
  error: { code?: string; message?: string } | null | undefined
): boolean {
  if (!error) return false;
  const msg = String(error.message ?? "").toLowerCase();
  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    error.code === "PGRST204" ||
    msg.includes("booking_messages") ||
    msg.includes("does not exist")
  );
}

export async function listChatMessages(
  admin: SupabaseClient,
  sessionKey: string
): Promise<{
  messages: BookingChatMessage[];
  storage: "supabase" | "memory";
}> {
  const { data, error } = await admin
    .from("booking_messages")
    .select("*")
    .eq("session_key", sessionKey)
    .order("created_at", { ascending: true });

  if (error) {
    if (isMissingTableError(error)) {
      const mem = getMemoryStore().get(sessionKey) ?? [];
      return { messages: [...mem], storage: "memory" };
    }
    throw new Error(error.message || "Failed to load chat messages.");
  }

  return {
    messages: ((data ?? []) as BookingChatMessage[]).map((row) => ({ ...row })),
    storage: "supabase",
  };
}

export async function appendChatMessage(
  admin: SupabaseClient,
  input: {
    booking_id: string | null;
    session_key: string;
    mode: ChatMode;
    sender_role: ChatSenderRole;
    sender_name: string;
    content: string;
    is_quick_chip?: boolean;
  }
): Promise<{
  message: BookingChatMessage;
  storage: "supabase" | "memory";
}> {
  const nowIso = new Date().toISOString();
  const payload = {
    booking_id: input.booking_id,
    session_key: input.session_key,
    mode: input.mode,
    sender_role: input.sender_role,
    sender_name: input.sender_name,
    content: input.content,
    is_quick_chip: Boolean(input.is_quick_chip),
    created_at: nowIso,
  };

  const { data, error } = await admin
    .from("booking_messages")
    .insert(payload)
    .select("*")
    .single();

  if (error || !data) {
    if (isMissingTableError(error)) {
      const memMessage: BookingChatMessage = {
        id: randomUUID(),
        ...payload,
      };
      const store = getMemoryStore();
      const existing = store.get(input.session_key) ?? [];
      store.set(input.session_key, [...existing, memMessage]);
      return { message: memMessage, storage: "memory" };
    }
    throw new Error(error?.message || "Failed to save chat message.");
  }

  return {
    message: data as BookingChatMessage,
    storage: "supabase",
  };
}
