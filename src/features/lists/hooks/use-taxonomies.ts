"use client";

import { type SupabaseClient } from "@supabase/supabase-js";
import { useCallback, useState } from "react";

import { feedback } from "@/shared/lib/feedback";
import { type Database } from "@/shared/types/database";

import { normalizeText } from "../lib";
import { listQueries } from "../queries/list-queries";
import { type Group, type ItemType, type Wanter } from "../types";

type Client = SupabaseClient<Database>;

/**
 * Criar já existente devolve o existente em vez de duplicar: a busca é sem
 * acento e sem caixa, então "cozinha" encontra "Cozinha" e "mae" encontra "Mãe".
 */
function findByName<T extends { name: string }>(entries: T[], name: string): T | null {
  return entries.find((entry) => normalizeText(entry.name) === normalizeText(name)) ?? null;
}

function nextSortOrder(entries: { sort_order: number }[]): number {
  return entries.reduce((highest, entry) => Math.max(highest, entry.sort_order), 0) + 1;
}

export type TaxonomyTable = "item_groups" | "item_types";

/**
 * O nome é único por espaço, inclusive entre os excluídos. Criar de novo um nome
 * que foi excluído traz o antigo de volta em vez de esbarrar no índice.
 */
async function insertOrRestore(
  supabase: Client,
  table: TaxonomyTable,
  row: { name: string; sort_order: number; workspace_id: string },
) {
  const inserted = await supabase.from(table).insert(row).select().single();
  if (inserted.error?.code !== "23505") return inserted;
  return supabase
    .from(table)
    .update({ archived_at: null, sort_order: row.sort_order })
    .eq("workspace_id", row.workspace_id)
    .eq("name", row.name)
    .select()
    .single();
}

/**
 * O que o espaço conhece: grupos, tipos e pessoas.
 *
 * Vivem no espaço, não na lista: "Cozinha" e "Mãe" servem a todas as listas da
 * mesma casa. São listas curtas e mudam raramente, então o realtime aqui
 * recarrega inteiro em vez de encaixar linha por linha — o custo é baixo e
 * evita duplicar a lógica de merge dos itens.
 */
export function useTaxonomies(
  initialGroups: Group[],
  initialTypes: ItemType[],
  initialWanters: Wanter[],
  workspaceId: string,
  supabase: Client,
) {
  const [groups, setGroups] = useState<Group[]>(initialGroups);
  const [types, setTypes] = useState<ItemType[]>(initialTypes);
  const [wanters, setWanters] = useState<Wanter[]>(initialWanters);

  const reload = useCallback(async () => {
    const [groupsRes, typesRes, wantersRes] = await Promise.all([
      listQueries.groups(supabase, workspaceId),
      listQueries.types(supabase, workspaceId),
      listQueries.wanters(supabase, workspaceId),
    ]);
    if (groupsRes.data) setGroups(groupsRes.data);
    if (typesRes.data) setTypes(typesRes.data);
    if (wantersRes.data) setWanters(wantersRes.data);
  }, [supabase, workspaceId]);

  const createGroup = useCallback(
    async (rawName: string) => {
      const name = rawName.trim();
      const existing = findByName(groups, name);
      if (existing) return existing.id;

      const { data, error } = await insertOrRestore(supabase, "item_groups", {
        name,
        sort_order: nextSortOrder(groups),
        workspace_id: workspaceId,
      });

      if (error) {
        feedback.error("Não consegui adicionar a área.", {
          event: "list.group_add_failed",
          error,
        });
        return null;
      }

      setGroups((current) =>
        current.some((group) => group.id === data.id) ? current : [...current, data],
      );
      feedback.success("Área adicionada.", {
        event: "list.group_add_succeeded",
        context: { groupId: data.id },
      });
      return data.id;
    },
    [groups, supabase, workspaceId],
  );

  const createType = useCallback(
    async (rawName: string) => {
      const name = rawName.trim();
      const existing = findByName(types, name);
      if (existing) return existing.id;

      const { data, error } = await insertOrRestore(supabase, "item_types", {
        name,
        sort_order: nextSortOrder(types),
        workspace_id: workspaceId,
      });

      if (error) {
        feedback.error("Não consegui adicionar a categoria.", {
          event: "list.type_add_failed",
          error,
        });
        return null;
      }

      setTypes((current) =>
        current.some((type) => type.id === data.id) ? current : [...current, data],
      );
      feedback.success("Categoria adicionada.", {
        event: "list.type_add_succeeded",
        context: { typeId: data.id },
      });
      return data.id;
    },
    [types, supabase, workspaceId],
  );

  /**
   * Pessoa criada aqui não tem conta: é "Mãe", "Sogro", "Afilhada". Quem
   * participa do espaço já entrou por trigger quando virou participante.
   */
  const createWanter = useCallback(
    async (rawName: string) => {
      const name = rawName.trim();
      const existing = findByName(wanters, name);
      if (existing) return existing.id;

      const { data, error } = await supabase
        .from("wanters")
        .insert({ name, sort_order: nextSortOrder(wanters), workspace_id: workspaceId })
        .select()
        .single();

      if (error) {
        feedback.error("Não consegui adicionar a pessoa.", {
          event: "list.wanter_add_failed",
          error,
        });
        return null;
      }

      setWanters((current) =>
        current.some((wanter) => wanter.id === data.id) ? current : [...current, data],
      );
      feedback.success("Pessoa adicionada.", {
        event: "list.wanter_add_succeeded",
        context: { wanterId: data.id },
      });
      return data.id;
    },
    [wanters, supabase, workspaceId],
  );

  /**
   * Renomear e excluir valem para área e categoria, que funcionam igual. Excluir
   * é arquivar: o registro fica (o nome volta se alguém criar de novo), e os
   * itens que estavam nele passam a "sem área".
   */
  const manage = useCallback(
    (table: TaxonomyTable) => {
      const isGroup = table === "item_groups";
      const setEntries = isGroup ? setGroups : setTypes;
      const entries = isGroup ? groups : types;
      const noun = isGroup ? "a área" : "a categoria";
      const column = isGroup ? "group_id" : "type_id";

      async function rename(id: string, rawName: string): Promise<boolean> {
        const name = rawName.trim();
        if (!name) return false;
        const clash = findByName(entries, name);
        if (clash && clash.id !== id) {
          feedback.info(`Já existe ${isGroup ? "uma área" : "uma categoria"} com esse nome.`, {
            event: "list.taxonomy_rename_duplicate",
          });
          return false;
        }

        const { error } = await supabase.from(table).update({ name }).eq("id", id);
        if (error) {
          feedback.error(`Não consegui renomear ${noun}.`, {
            event: "list.taxonomy_rename_failed",
            error,
          });
          return false;
        }
        setEntries((current) =>
          current.map((entry) => (entry.id === id ? { ...entry, name } : entry)),
        );
        return true;
      }

      async function archive(id: string): Promise<boolean> {
        const { error } = await supabase
          .from(table)
          .update({ archived_at: new Date().toISOString() })
          .eq("id", id);
        if (error) {
          feedback.error(`Não consegui excluir ${noun}.`, {
            event: "list.taxonomy_archive_failed",
            error,
          });
          return false;
        }
        // Os itens ficam; só perdem a etiqueta.
        const { error: itemsError } = await supabase
          .from("items")
          .update(isGroup ? { group_id: null } : { type_id: null })
          .eq(column, id);
        if (itemsError) {
          feedback.error("Excluí, mas alguns itens ainda mostram o nome antigo.", {
            event: "list.taxonomy_detach_failed",
            error: itemsError,
          });
        }
        setEntries((current) => current.filter((entry) => entry.id !== id));
        return true;
      }

      return { rename, archive };
    },
    [groups, types, supabase],
  );

  return { groups, types, wanters, reload, createGroup, createType, createWanter, manage };
}
