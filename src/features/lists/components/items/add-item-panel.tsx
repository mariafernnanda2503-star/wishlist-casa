"use client";

import { type SharedTarget } from "@/shared/lib/share-target";
import { Dialog } from "@/ui/primitives";

import { type Group, type ItemType, type ItemDraft, type ListKind, type Wanter } from "../../types";

import { EMPTY_ITEM_FORM, ItemForm } from "./item-form";

type AddItemDialogProps = {
  groups: Group[];
  types: ItemType[];
  wanters: Wanter[];
  kind: ListKind;
  /** Quem está cadastrando — o item já nasce marcado como dela. */
  currentUserId: string;
  onAdd: (draft: ItemDraft) => Promise<boolean>;
  onCreateGroup: (name: string) => Promise<string | null>;
  onCreateType: (name: string) => Promise<string | null>;
  onCreateWanter: (name: string) => Promise<string | null>;
  sharedDraft: SharedTarget | null;
  /** Nome já digitado na busca; ganha do título compartilhado. */
  initialName: string;
  onClose: () => void;
};

/** Cadastro completo do item. Quem abre é o botão da lista ou a busca. */
export function AddItemDialog({
  groups,
  types,
  wanters,
  kind,
  currentUserId,
  onAdd,
  onCreateGroup,
  onCreateType,
  onCreateWanter,
  sharedDraft,
  initialName,
  onClose,
}: AddItemDialogProps) {
  // O palpite mais provável é que quem cadastra é quem quer — e desmarcar é um
  // toque. No mercado o campo nem aparece, então o palpite não atrapalha.
  const mine = wanters.flatMap((wanter) =>
    wanter.profile_id === currentUserId ? [wanter.id] : [],
  );

  async function handleAdd(draft: ItemDraft) {
    if (await onAdd(draft)) onClose();
  }

  return (
    <Dialog
      title="Adicionar item"
      eyebrow={kind === "shopping" ? "Lista de compras" : "Lista de desejos"}
      closeLabel="Fechar cadastro"
      onClose={onClose}
    >
      <ItemForm
        groups={groups}
        types={types}
        wanters={wanters}
        kind={kind}
        initialValues={{
          ...EMPTY_ITEM_FORM,
          name: initialName || (sharedDraft?.title ?? ""),
          link: sharedDraft?.url ?? "",
          wanterIds: mine,
        }}
        submitLabel="Adicionar"
        focusNameOnMount
        startWithDetailsOpen={Boolean(sharedDraft?.url)}
        onCancel={onClose}
        onSubmit={handleAdd}
        onCreateGroup={onCreateGroup}
        onCreateType={onCreateType}
        onCreateWanter={onCreateWanter}
      />
    </Dialog>
  );
}
