import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { Json } from "@/types/database";

export interface AuditEntry {
  actorUserId: string | null;
  actorType?: "user" | "system" | "service";
  action: string;
  tableName?: string | null;
  recordPk?: string | null;
  newData?: Record<string, unknown> | null;
}

/**
 * Writes an audit log row for an important action that is not a plain row
 * change (for example sign-in, sign-out, or role changes).
 *
 * Uses the server-only service-role client. Call it only after the caller
 * has been authenticated and authorized. The write is best effort so an
 * audit failure does not break the main action. Never put secrets in data.
 */
export async function writeAuditLog(entry: AuditEntry): Promise<void> {
  if (typeof window !== "undefined") return;

  const admin = createSupabaseAdminClient();
  if (!admin) return;

  try {
    const { error } = await admin.from("audit_logs").insert({
      actor_user_id: entry.actorUserId,
      actor_type: entry.actorType ?? (entry.actorUserId ? "user" : "system"),
      action: entry.action,
      table_name: entry.tableName ?? null,
      record_pk: entry.recordPk ?? null,
      new_data: (entry.newData ?? null) as Json | null,
    });

    if (error) {
      console.error("Audit log write failed:", error.message);
    }
  } catch (error) {
    console.error("Audit log write failed:", error);
  }
}
