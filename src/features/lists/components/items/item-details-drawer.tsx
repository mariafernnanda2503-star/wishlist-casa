"use client";

import { useState } from "react";

import { cn } from "@/shared/lib/cn";
import { ChartLineIcon, ChevronDownIcon, LinkIcon, TrashIcon } from "@/ui/icons";
import { Drawer } from "@/ui/primitives";

import { createActorLookup, priceToInput } from "../../lib";
import { type ItemFormValues } from "../../schemas";
import {
  type Group,
  type ItemType,
  type Wanter,
  type Item,
  type ItemDraft,
  type ListKind,
  type Profile,
} from "../../types";
import { PriceHistorySection } from "../prices/price-history-section";

import { ItemForm } from "./item-form";

type ItemDetailsDrawerProps = {
  item: Item;
  groups: Group[];
  types: ItemType[];
  wanters: Wanter[];
  kind: ListKind;
  profiles: Profile[];
  currentUserId: string;
  onClose: () => void;
  onSave: (id: string, draft: ItemDraft) => Promise<boolean>;
  onCreateGroup: (name: string) => Promise<string | null>;
  onCreateType: (name: string) => Promise<string | null>;
  onCreateWanter: (name: string) => Promise<string | null>;
  onDelete: () => void;
};

const dateFormatter = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  year: "2-digit",
  timeZone: "America/Sao_Paulo",
});

function toFormValues(item: Item): ItemFormValues {
  return {
    name: item.name,
    price: priceToInput(item.price),
    priceTarget: priceToInput(item.price_target),
    quantity: String(item.quantity).replace(".", ","),
    unit: item.unit ?? "",
    wanterIds: item.wanter_ids,
    priority: item.priority,
    link: item.link ?? "",
    note: item.note ?? "",
    groupId: item.group_id ?? "",
    typeId: item.type_id ?? "",
  };
}

/**
 * Tocar no item abre direto a edição: o resumo repetia o que a linha da lista
 * já mostra e custava um toque a mais. Preços vistos ficam numa linha que
 * expande — valem para o item caro que se está esperando baixar, não para todos.
 */
export function ItemDetailsDrawer({
  item,
  groups,
  types,
  wanters,
  kind,
  profiles,
  currentUserId,
  onClose,
  onSave,
  onCreateGroup,
  onCreateType,
  onCreateWanter,
  onDelete,
}: ItemDetailsDrawerProps) {
  const [pricesOpen, setPricesOpen] = useState(false);
  const actor = createActorLookup(profiles, currentUserId);

  async function handleSave(draft: ItemDraft) {
    if (await onSave(item.id, draft)) onClose();
  }

  const added = `Adicionado por ${actor(item.created_by)} em ${dateFormatter.format(new Date(item.created_at))}`;
  const bought = item.purchased_at
    ? `Comprado por ${actor(item.purchased_by)} em ${dateFormatter.format(new Date(item.purchased_at))}`
    : null;

  return (
    <Drawer
      title={item.name}
      eyebrow={kind === "shopping" ? "Item do mercado" : "Item da lista"}
      closeLabel="Fechar item"
      onClose={onClose}
    >
      <div className="flex flex-col gap-4">
        <ItemForm
          key={item.id}
          showPriceTarget
          groups={groups}
          types={types}
          wanters={wanters}
          kind={kind}
          initialValues={toFormValues(item)}
          submitLabel="Salvar"
          onSubmit={handleSave}
          onCreateGroup={onCreateGroup}
          onCreateType={onCreateType}
          onCreateWanter={onCreateWanter}
        />

        {item.link ? (
          <a
            href={item.link}
            target="_blank"
            rel="noopener noreferrer"
            className="text-jade inline-flex items-center gap-1.5 self-start px-1 text-[13.5px] font-medium underline-offset-2 hover:underline"
          >
            <LinkIcon className="size-[15px]" />
            Abrir na loja
          </a>
        ) : null}

        <section className="border-line border-t pt-2">
          <button
            type="button"
            aria-expanded={pricesOpen}
            onClick={() => setPricesOpen((open) => !open)}
            className="text-ink-soft hover:text-ink flex min-h-10 w-full cursor-pointer items-center gap-2 px-1 text-[13.5px] font-medium"
          >
            <ChartLineIcon className="size-[15px]" />
            <span className="flex-1 text-left">Preços vistos</span>
            <ChevronDownIcon
              className={cn("size-3 transition-transform duration-100", pricesOpen && "rotate-180")}
            />
          </button>
          {pricesOpen ? (
            <div className="pt-2">
              <PriceHistorySection item={item} onRegistered={() => undefined} />
            </div>
          ) : null}
        </section>

        <footer className="border-line text-ink-soft flex items-end justify-between gap-3 border-t px-1 pt-3 text-[12px] leading-snug">
          <p>
            {added}
            {bought ? <span className="block">{bought}</span> : null}
          </p>
          <button
            type="button"
            onClick={onDelete}
            className="text-danger inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1.5 text-[13px] font-medium hover:underline"
          >
            <TrashIcon className="size-[14px]" />
            Excluir
          </button>
        </footer>
      </div>
    </Drawer>
  );
}
