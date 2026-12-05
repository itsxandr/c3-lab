import type { SupabaseClient } from "@supabase/supabase-js";
import type { PullRow, PushRow, Remote } from "./engine";

export function supabaseRemote(sb: SupabaseClient): Remote {
  return {
    async push(rows: PushRow[]) {
      const { error } = await sb.from("user_data").upsert(
        rows.map((r) => ({ kind: r.kind, id: r.id, data: r.data, deleted: r.deleted })),
        { onConflict: "user_id,kind,id" },
      );
      if (error) throw new Error(error.message);
    },
    async pull(since, limit) {
      let q = sb.from("user_data").select("kind,id,data,deleted,updated_at").order("updated_at", { ascending: true }).limit(limit);
      if (since) q = q.gt("updated_at", since);
      const { data, error } = await q;
      if (error) throw new Error(error.message);
      return (data ?? []) as PullRow[];
    },
  };
}
