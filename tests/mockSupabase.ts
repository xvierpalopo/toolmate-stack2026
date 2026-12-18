import type { SupabaseClient } from "@supabase/supabase-js";
import { haversineKm, parsePostgisPoint } from "@/lib/supabase";

export type MockRow = Record<string, unknown>;

export interface MockSupabaseStore {
  bookings: MockRow[];
  availability_slots: MockRow[];
  service_requests: MockRow[];
  escrow_transactions: MockRow[];
  technicians: MockRow[];
  profiles: MockRow[];
  booking_messages: MockRow[];
}

export type MockTableName = keyof MockSupabaseStore;

interface QueryError {
  code?: string;
  message: string;
}

interface QueryResult {
  data: unknown;
  error: QueryError | null;
}

type FilterFn = (row: MockRow) => boolean;

function nextUuid(counter: number): string {
  const tail = counter.toString(16).padStart(12, "0");
  return `aaaaaaaa-aaaa-4aaa-8aaa-${tail}`;
}

function resolveRowColumn(row: MockRow, col: string): unknown {
  if (!col.includes("->")) {
    return row[col];
  }
  const parts = col.split(/->>|->/).filter(Boolean);
  let curr: unknown = row;
  for (const part of parts) {
    if (curr === null || curr === undefined || typeof curr !== "object") {
      return undefined;
    }
    curr = (curr as Record<string, unknown>)[part];
  }
  return curr;
}

function compareMockValues(a: unknown, b: unknown): number {
  if (typeof a === "number" && typeof b === "number" && Number.isFinite(a) && Number.isFinite(b)) {
    return a - b;
  }
  if (typeof a === "string" && typeof b === "string") {
    const isoLike = /^\d{4}-\d{2}-\d{2}/;
    if (isoLike.test(a) && isoLike.test(b)) {
      const aMs = Date.parse(a);
      const bMs = Date.parse(b);
      if (Number.isFinite(aMs) && Number.isFinite(bMs)) {
        return aMs - bMs;
      }
    }
    return a.localeCompare(b);
  }
  return String(a ?? "").localeCompare(String(b ?? ""));
}

function parseOrFilter(expr: string): FilterFn {
  const clauses = expr
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);

  return (row: MockRow) =>
    clauses.some((clause) => {
      const match = clause.match(/^([^.]+)\.eq\.(.+)$/);
      if (!match) return false;
      const [, col, val] = match;
      return String(row[col] ?? "") === val;
    });
}

export function createMockSupabase(seed?: Partial<MockSupabaseStore>) {
  const store: MockSupabaseStore = {
    bookings: (seed?.bookings ?? []).map((r) => ({ ...r })),
    availability_slots: (seed?.availability_slots ?? []).map((r) => ({ ...r })),
    service_requests: (seed?.service_requests ?? []).map((r) => ({ ...r })),
    escrow_transactions: (seed?.escrow_transactions ?? []).map((r) => ({ ...r })),
    technicians: (seed?.technicians ?? []).map((r) => ({ ...r })),
    profiles: (seed?.profiles ?? []).map((r) => ({ ...r })),
    booking_messages: (seed?.booking_messages ?? []).map((r) => ({ ...r })),
  };

  let idCounter = 1;
  let nextInsertError: { table: MockTableName; error: QueryError } | null = null;
  let mockAuthUser: {
    id: string;
    email?: string;
    user_metadata?: Record<string, unknown>;
  } | null = null;

  function setNextInsertError(table: MockTableName, error: QueryError | null) {
    nextInsertError = error ? { table, error } : null;
  }

  function setMockAuthUser(
    user: {
      id: string;
      email?: string;
      user_metadata?: Record<string, unknown>;
    } | null
  ) {
    mockAuthUser = user;
  }

  class QueryBuilder implements PromiseLike<QueryResult> {
    private action: "select" | "insert" | "update" | "upsert" | "delete" =
      "select";
    private selectCols = "*";
    private payload: MockRow | MockRow[] | null = null;
    private upsertConflictCol = "id";
    private filters: FilterFn[] = [];
    private orderSpec: { col: string; ascending: boolean } | null = null;
    private rangeSpec: { from: number; to: number } | null = null;
    private limitCount: number | null = null;
    private mode: "many" | "single" | "maybeSingle" = "many";

    constructor(private readonly table: MockTableName) {}

    select(cols = "*") {
      this.selectCols = cols;
      return this;
    }

    insert(payload: MockRow | MockRow[]) {
      this.action = "insert";
      this.payload = payload;
      return this;
    }

    update(patch: MockRow) {
      this.action = "update";
      this.payload = patch;
      return this;
    }

    upsert(payload: MockRow | MockRow[], opts?: { onConflict?: string }) {
      this.action = "upsert";
      this.payload = payload;
      this.upsertConflictCol = opts?.onConflict || "id";
      return this;
    }

    delete() {
      this.action = "delete";
      return this;
    }

    eq(col: string, val: unknown) {
      this.filters.push((row) => resolveRowColumn(row, col) === val);
      return this;
    }

    neq(col: string, val: unknown) {
      this.filters.push((row) => resolveRowColumn(row, col) !== val);
      return this;
    }

    gte(col: string, val: unknown) {
      this.filters.push((row) => {
        const v = resolveRowColumn(row, col);
        return v !== null && v !== undefined && compareMockValues(v, val) >= 0;
      });
      return this;
    }

    gt(col: string, val: unknown) {
      this.filters.push((row) => {
        const v = resolveRowColumn(row, col);
        return v !== null && v !== undefined && compareMockValues(v, val) > 0;
      });
      return this;
    }

    lte(col: string, val: unknown) {
      this.filters.push((row) => {
        const v = resolveRowColumn(row, col);
        return v !== null && v !== undefined && compareMockValues(v, val) <= 0;
      });
      return this;
    }

    lt(col: string, val: unknown) {
      this.filters.push((row) => {
        const v = resolveRowColumn(row, col);
        return v !== null && v !== undefined && compareMockValues(v, val) < 0;
      });
      return this;
    }

    in(col: string, vals: unknown[]) {
      const allowed = new Set(vals);
      this.filters.push((row) => allowed.has(row[col]));
      return this;
    }

    or(expr: string) {
      this.filters.push(parseOrFilter(expr));
      return this;
    }

    order(col: string, opts?: { ascending?: boolean }) {
      this.orderSpec = { col, ascending: opts?.ascending ?? true };
      return this;
    }

    range(from: number, to: number) {
      this.rangeSpec = { from, to };
      return this;
    }

    limit(count: number) {
      this.limitCount = count;
      return this;
    }

    single() {
      this.mode = "single";
      return this;
    }

    maybeSingle() {
      this.mode = "maybeSingle";
      return this;
    }

    private formatRows(rows: MockRow[]): MockRow[] {
      let result = rows.map((row) => {
        const copy = { ...row };
        if (
          this.table === "technicians" &&
          this.selectCols.includes("profiles")
        ) {
          const profile = store.profiles.find((p) => p.id === row.user_id);
          if (profile) {
            copy.profiles = { ...profile };
          }
        }
        return copy;
      });

      if (this.orderSpec) {
        const { col, ascending } = this.orderSpec;
        result = [...result].sort((a, b) => {
          const aVal = String(a[col] ?? "");
          const bVal = String(b[col] ?? "");
          return ascending
            ? aVal.localeCompare(bVal)
            : bVal.localeCompare(aVal);
        });
      }

      if (this.rangeSpec) {
        const start = Math.max(0, this.rangeSpec.from);
        const end = Math.max(start, this.rangeSpec.to + 1);
        result = result.slice(start, end);
      } else if (this.limitCount !== null) {
        result = result.slice(0, Math.max(0, this.limitCount));
      }

      return result;
    }

    private execute(): QueryResult {
      const tableRows = store[this.table];
      if (!tableRows) {
        return { data: [], error: null };
      }

      if (this.action === "delete") {
        const kept: MockRow[] = [];
        const deleted: MockRow[] = [];
        for (const row of tableRows) {
          if (this.filters.every((fn) => fn(row))) {
            deleted.push({ ...row });
          } else {
            kept.push(row);
          }
        }
        tableRows.length = 0;
        tableRows.push(...kept);
        return { data: deleted, error: null };
      }

      if (this.action === "insert") {
        if (nextInsertError && nextInsertError.table === this.table) {
          const err = nextInsertError.error;
          nextInsertError = null;
          return { data: null, error: err };
        }

        const rawItems = Array.isArray(this.payload)
          ? this.payload
          : this.payload
            ? [this.payload]
            : [];
        if (this.table === "bookings") {
          const terminalStatuses = new Set([
            "COMPLETED",
            "HANDOVER_COMPLETED",
            "CANCELLED",
            "REBOOK_REQUIRED",
            "REFUNDED",
          ]);
          for (const item of rawItems) {
            const status = String(item.status ?? "");
            if (!terminalStatuses.has(status) && item.slot_id) {
              const conflict = tableRows.some(
                (r) =>
                  r.slot_id === item.slot_id &&
                  !terminalStatuses.has(String(r.status ?? ""))
              );
              if (conflict) {
                return {
                  data: null,
                  error: {
                    code: "23505",
                    message:
                      'duplicate key value violates unique constraint "idx_bookings_active_slot"',
                  },
                };
              }
            }
          }
        }
        const nowIso = new Date().toISOString();
        const inserted: MockRow[] = rawItems.map((item) => {
          const row: MockRow = {
            id: typeof item.id === "string" ? item.id : nextUuid(idCounter++),
            created_at:
              typeof item.created_at === "string" ? item.created_at : nowIso,
            updated_at:
              typeof item.updated_at === "string" ? item.updated_at : nowIso,
            ...item,
          };
          tableRows.push(row);
          return { ...row };
        });

        if (this.mode === "single" || this.mode === "maybeSingle") {
          return { data: inserted[0] ?? null, error: null };
        }
        return { data: inserted, error: null };
      }

      if (this.action === "upsert") {
        const rawItems = Array.isArray(this.payload)
          ? this.payload
          : this.payload
            ? [this.payload]
            : [];
        const nowIso = new Date().toISOString();
        const upserted: MockRow[] = rawItems.map((item) => {
          const conflictKey = this.upsertConflictCol;
          const existing = tableRows.find(
            (r) =>
              item[conflictKey] !== undefined &&
              r[conflictKey] === item[conflictKey]
          );
          if (existing) {
            Object.assign(existing, item, { updated_at: nowIso });
            return { ...existing };
          }
          const row: MockRow = {
            id: typeof item.id === "string" ? item.id : nextUuid(idCounter++),
            created_at:
              typeof item.created_at === "string" ? item.created_at : nowIso,
            updated_at:
              typeof item.updated_at === "string" ? item.updated_at : nowIso,
            ...item,
          };
          tableRows.push(row);
          return { ...row };
        });

        if (this.mode === "single" || this.mode === "maybeSingle") {
          return { data: upserted[0] ?? null, error: null };
        }
        return { data: upserted, error: null };
      }

      if (this.action === "update") {
        const patch = (this.payload ?? {}) as MockRow;
        const matched: MockRow[] = [];
        for (const row of tableRows) {
          if (this.filters.every((fn) => fn(row))) {
            Object.assign(row, patch);
            matched.push({ ...row });
          }
        }

        if (this.mode === "single") {
          if (matched.length === 0) {
            return {
              data: null,
              error: { code: "PGRST116", message: "No rows updated" },
            };
          }
          return { data: matched[0], error: null };
        }
        if (this.mode === "maybeSingle") {
          return { data: matched[0] ?? null, error: null };
        }
        return { data: matched, error: null };
      }

      // select
      const filtered = tableRows.filter((row) =>
        this.filters.every((fn) => fn(row))
      );
      const formatted = this.formatRows(filtered);

      if (this.mode === "single") {
        if (formatted.length === 0) {
          return {
            data: null,
            error: { code: "PGRST116", message: "Row not found" },
          };
        }
        return { data: formatted[0], error: null };
      }
      if (this.mode === "maybeSingle") {
        return { data: formatted[0] ?? null, error: null };
      }
      return { data: formatted, error: null };
    }

    then<TResult1 = QueryResult, TResult2 = never>(
      onfulfilled?:
        | ((value: QueryResult) => TResult1 | PromiseLike<TResult1>)
        | null,
      onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
    ): Promise<TResult1 | TResult2> {
      return Promise.resolve(this.execute()).then(onfulfilled, onrejected);
    }
  }

  const client = {
    from(table: MockTableName) {
      return new QueryBuilder(table);
    },
    async rpc(fnName: string, params?: Record<string, unknown>) {
      if (fnName === "get_technicians_nearby") {
        const originLat = Number(params?.p_lat ?? -6.3645);
        const originLng = Number(params?.p_lng ?? 106.824);
        const category =
          typeof params?.p_category === "string" && params.p_category
            ? params.p_category
            : null;

        const rows = store.technicians
          .filter((t) => !category || t.trade_category === category)
          .map((t) => {
            const profile = store.profiles.find((p) => p.id === t.user_id);
            const coords = parsePostgisPoint(t.location);
            const distanceKm = coords
              ? Math.round(
                  haversineKm(originLat, originLng, coords.lat, coords.lng) * 100
                ) / 100
              : 999;
            return {
              ...t,
              rating: Number(t.rating ?? 0),
              full_name: String(profile?.full_name ?? "Technician"),
              email: String(profile?.email ?? ""),
              phone: (profile?.phone as string | null) ?? null,
              lat: coords?.lat ?? null,
              lng: coords?.lng ?? null,
              distance_km: distanceKm,
            };
          })
          .sort(
            (a, b) =>
              a.distance_km - b.distance_km ||
              Number(b.rating ?? 0) - Number(a.rating ?? 0)
          );

        return { data: rows, error: null };
      }
      return { data: null, error: { message: `RPC ${fnName} not mocked` } };
    },
    auth: {
      async getUser(token?: string) {
        if (!token || !mockAuthUser) {
          return {
            data: { user: null },
            error: { message: "Invalid token" },
          };
        }
        return {
          data: { user: mockAuthUser },
          error: null,
        };
      },
    },
    storage: {
      from(bucket: string) {
        return {
          async upload(path: string) {
            return { data: { path }, error: null };
          },
          getPublicUrl(path: string) {
            return {
              data: {
                publicUrl: `https://mock.supabase.co/storage/v1/object/public/${bucket}/${path}`,
              },
            };
          },
        };
      },
    },
  } as unknown as SupabaseClient;

  return { client, store, setNextInsertError, setMockAuthUser };
}
