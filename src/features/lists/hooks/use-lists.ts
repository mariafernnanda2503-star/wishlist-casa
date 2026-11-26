"use client";

import { useCallback, useMemo, useState } from "react";

import { feedback } from "@/shared/lib/feedback";
import { createClient } from "@/shared/lib/supabase/client";

import { type ListKind } from "../types";

/** Criar, renomear e arquivar listas de um workspace. */
export function useLists(workspaceId: string) {
  const supabase = useMemo(() => createClient(), []);
  const [saving, setSaving] = useState(false);

  const createList = useCallback(
    async (rawName: string, kind: ListKind) => {
      const name = rawName.trim();
      if (!name || saving) return null;

      setSaving(true);
      const { data, error } = await supabase
        .from("lists")
        .insert({ name, kind, workspace_id: workspaceId })
        .select("id")
        .single();
      setSaving(false);

      if (error) {
        feedback.error("Não consegui criar a lista.", {
          event: "list.create_failed",
          error,
          context: { workspaceId, kind },
        });
        return null;
      }

      feedback.success("Lista criada.", {
        event: "list.create_succeeded",
        context: { listId: data.id, kind },
      });
      return data.id;
    },
    [supabase, workspaceId, saving],
  );

  const renameList = useCallback(
    async (listId: string, rawName: string) => {
      const name = rawName.trim();
      if (!name || saving) return false;

      setSaving(true);
      const { error } = await supabase.from("lists").update({ name }).eq("id", listId);
      setSaving(false);

      if (error) {
        feedback.error("Não consegui renomear a lista.", {
          event: "list.rename_failed",
          error,
          context: { listId },
        });
        return false;
      }

      feedback.success("Lista renomeada.", {
        event: "list.rename_succeeded",
        context: { listId },
      });
      return true;
    },
    [supabase, saving],
  );

  /**
   * Apaga de verdade: itens, preços vistos e idas ao mercado vão junto pelo
   * `on delete cascade`. Arquivar escondia a lista sem ter onde reencontrá-la,
   * o que na prática era excluir sem poder desfazer — só que sem dizer.
   */
  const deleteList = useCallback(
    async (listId: string) => {
      if (saving) return false;

      setSaving(true);
      const { data, error } = await supabase.from("lists").delete().eq("id", listId).select("id");
      setSaving(false);

      if (error || !data?.length) {
        feedback.error("Não consegui excluir a lista.", {
          event: "list.delete_failed",
          error: error ?? new Error("nenhuma linha apagada"),
          context: { listId },
        });
        return false;
      }

      feedback.success("Lista excluída.", {
        event: "list.delete_succeeded",
        context: { listId },
      });
      return true;
    },
    [supabase, saving],
  );

  return { createList, renameList, deleteList, saving };
}
