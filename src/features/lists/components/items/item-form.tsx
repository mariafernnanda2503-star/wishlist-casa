"use client";

import { useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";

import { cn } from "@/shared/lib/cn";
import { feedback } from "@/shared/lib/feedback";
import { CheckIcon, ChevronDownIcon, PlusIcon, SearchIcon, SpinnerIcon, XIcon } from "@/ui/icons";
import { Button, Input, MenuButton } from "@/ui/primitives";

import {
  formatPrice,
  parsePriceInput,
  PRIORITIES,
  PRIORITY_FORM_LABEL,
  priceToInput,
} from "../../lib";
import { itemDraftSchema, type ItemFormValues } from "../../schemas";
import { type Group, type ItemType, type ItemDraft, type ListKind, type Wanter } from "../../types";

import { WanterPicker } from "./wanter-picker";

export const EMPTY_ITEM_FORM: ItemFormValues = {
  name: "",
  price: "",
  priceTarget: "",
  quantity: "1",
  unit: "",
  wanterIds: [],
  priority: "media",
  link: "",
  note: "",
  groupId: "",
  typeId: "",
};

type ItemFormProps = {
  groups: Group[];
  types: ItemType[];
  wanters: Wanter[];
  /**
   * O que a lista pede em cada caso. No mercado o item tem unidade e o preço é
   * o que se costuma pagar; alvo de preço e link são de quem persegue uma
   * compra específica, não de quem repõe arroz.
   */
  kind?: ListKind;
  initialValues?: ItemFormValues;
  submitLabel: string;
  /** Só o formulário de edição passa isto — é o que faz o botão Cancelar aparecer. */
  onCancel?: () => void;
  onSubmit: (draft: ItemDraft) => void | Promise<void>;
  onCreateGroup: (name: string) => Promise<string | null>;
  onCreateType: (name: string) => Promise<string | null>;
  onCreateWanter: (name: string) => Promise<string | null>;
  focusNameOnMount?: boolean;
  /** "Compro se abaixo de…" — só a edição mostra; o cadastro rápido dispensa. */
  showPriceTarget?: boolean;
  /** Link compartilhado: abre "Mais detalhes" para mostrar o que veio da loja. */
  startWithDetailsOpen?: boolean;
};

/** Alta vermelha, média amarela, baixa verde — as mesmas cores das etiquetas. */
const PRIORITY_TEXT_CLASS = {
  alta: "text-priority-alta",
  media: "text-priority-media",
  baixa: "text-priority-baixa",
} as const;

type ChoiceMenuProps = {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
  createLabel?: string;
  onCreate?: () => void;
  /** Cor do valor escolhido; sem isto, o rosa da marca. */
  chosenClassName?: string;
};

/**
 * Escolha única em texto simples, igual aos filtros da lista. Vazio mostra o
 * nome do campo; escolhido mostra o valor em destaque.
 */
function ChoiceMenu({
  label,
  value,
  options,
  onChange,
  createLabel,
  onCreate,
  chosenClassName = "text-accent",
}: ChoiceMenuProps) {
  const chosen = options.find((option) => option.value === value && option.value !== "");

  return (
    <MenuButton
      label={
        <span className="max-w-[9rem] truncate whitespace-nowrap">
          {chosen ? chosen.label : label}
        </span>
      }
      triggerClassName={cn(
        "min-h-9 gap-1 text-[14px] transition-colors duration-100 focus-visible:underline",
        chosen ? cn(chosenClassName, "font-semibold") : "text-ink-soft hover:text-ink font-medium",
      )}
      chevronClassName="size-3"
      menuClassName="scrollbar-themed max-h-[50dvh] overflow-y-auto"
      menuMinWidth={200}
    >
      {(close) => (
        <div role="group" aria-label={label}>
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              role="menuitemradio"
              aria-checked={option.value === value}
              onClick={() => {
                onChange(option.value);
                close();
              }}
              className="hover:bg-surface flex min-h-10 w-full cursor-pointer items-center gap-2 rounded-[6px] px-2.5 text-left text-[14px]"
            >
              <span className="min-w-0 flex-1 truncate">{option.label}</span>
              {option.value === value ? (
                <CheckIcon className="text-accent size-4 shrink-0" />
              ) : null}
            </button>
          ))}
          {onCreate && createLabel ? (
            <button
              type="button"
              onClick={() => {
                close();
                onCreate();
              }}
              className="border-line text-accent hover:bg-surface mt-1 flex min-h-10 w-full cursor-pointer items-center gap-2 rounded-[6px] border-t px-2.5 text-left text-[14px] font-medium"
            >
              <PlusIcon className="size-[14px]" />
              {createLabel}
            </button>
          ) : null}
        </div>
      )}
    </MenuButton>
  );
}

export function ItemForm({
  groups,
  types,
  wanters,
  kind = "wishlist",
  initialValues = EMPTY_ITEM_FORM,
  submitLabel,
  onCancel,
  onSubmit,
  onCreateGroup,
  onCreateType,
  onCreateWanter,
  focusNameOnMount = false,
  showPriceTarget = false,
  startWithDetailsOpen = false,
}: ItemFormProps) {
  const [values, setValues] = useState<ItemFormValues>(initialValues);
  const [error, setError] = useState<string | null>(null);
  const [fetchingLink, setFetchingLink] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);
  // Fechado por padrão até na edição: o resumo ao lado do botão já diz o que tem.
  const [detailsOpen, setDetailsOpen] = useState(startWithDetailsOpen);
  const detailsPreview = [
    parsePriceInput(values.price) === null ? null : formatPrice(parsePriceInput(values.price)),
    values.note.trim() ? "nota" : null,
    values.link.trim() ? "link" : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const [creating, setCreating] = useState<"groupId" | "typeId" | null>(null);
  const [newChoiceName, setNewChoiceName] = useState("");
  const [savingChoice, setSavingChoice] = useState(false);

  const isShopping = kind === "shopping";

  // Grupo e tipo são opcionais: a entrada vazia é o "nenhuma" de verdade,
  // e o gatilho mostra o rótulo enquanto ela estiver escolhida.
  const groupOptions = useMemo(
    () => [
      { value: "", label: "Nenhuma" },
      ...groups.map((group) => ({ value: group.id, label: group.name })),
    ],
    [groups],
  );
  const typeOptions = useMemo(
    () => [
      { value: "", label: "Nenhuma" },
      ...types.map((type) => ({ value: type.id, label: type.name })),
    ],
    [types],
  );
  const priorityOptions = useMemo(
    () => PRIORITIES.map((priority) => ({ value: priority, label: PRIORITY_FORM_LABEL[priority] })),
    [],
  );

  function setField<K extends keyof ItemFormValues>(field: K, value: ItemFormValues[K]) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  async function fillFromLink(rawLink: string) {
    const link = rawLink.trim();
    if (!link.startsWith("http") || fetchingLink) return;

    setFetchingLink(true);
    try {
      const response = await fetch(`/api/link-preview?url=${encodeURIComponent(link)}`);
      const preview = (await response.json()) as { name: string | null; price: number | null };

      if (preview.name === null && preview.price === null) {
        feedback.info("Não consegui ler essa página. Preencha à mão.", {
          event: "link_preview.empty",
        });
        return;
      }

      // Só completa o que está vazio: o que a pessoa digitou vale mais do que
      // o que a loja publica.
      setValues((current) => ({
        ...current,
        link,
        name: current.name.trim() || (preview.name ?? ""),
        price: current.price.trim() || (preview.price === null ? "" : priceToInput(preview.price)),
      }));
      feedback.success("Dados do link preenchidos.", { event: "link_preview.filled" });
    } catch (cause) {
      feedback.error("Não consegui buscar os dados do link.", {
        event: "link_preview.failed",
        error: cause,
      });
    } finally {
      setFetchingLink(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const parsed = itemDraftSchema.safeParse(values);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Confira os campos do formulário.");
      return;
    }

    setError(null);
    await onSubmit(parsed.data);
  }

  async function createChoice(event: FormEvent | KeyboardEvent) {
    // Vive dentro do formulário do item: sem isto, o Enter enviaria o item.
    event.preventDefault();
    event.stopPropagation();
    const name = newChoiceName.trim();
    if (!creating || !name || savingChoice) return;

    setSavingChoice(true);
    const id = await (creating === "groupId" ? onCreateGroup : onCreateType)(name);
    setSavingChoice(false);
    if (id === null) return;
    setField(creating, id);
    setCreating(null);
    setNewChoiceName("");
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-2.5">
      {error ? <p className="text-danger text-[13px]">{error}</p> : null}

      {/* O que se lembra na hora: o nome e quantos. */}
      <div className="flex gap-2">
        <Input
          ref={nameRef}
          autoFocus={focusNameOnMount}
          type="text"
          aria-label="Nome do produto"
          placeholder="Nome do produto"
          className="min-w-0 flex-1"
          value={values.name}
          onChange={(event) => setField("name", event.target.value)}
        />
        <Input
          type="text"
          inputMode="decimal"
          aria-label="Quantidade"
          placeholder="Qtd"
          className="w-14 shrink-0 text-center"
          value={values.quantity}
          onChange={(event) => setField("quantity", event.target.value)}
        />
        {isShopping ? (
          <Input
            type="text"
            aria-label="Unidade"
            placeholder="un"
            maxLength={8}
            className="w-14 shrink-0 text-center"
            value={values.unit}
            onChange={(event) => setField("unit", event.target.value)}
          />
        ) : null}
      </div>

      {/* Mesma cara dos filtros da lista: texto simples que abre as opções. */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-1">
        <ChoiceMenu
          label="Área"
          value={values.groupId}
          options={groupOptions}
          onChange={(value) => setField("groupId", value)}
          createLabel="Nova área"
          onCreate={() => {
            setCreating("groupId");
            setNewChoiceName("");
          }}
        />
        <ChoiceMenu
          label="Categoria"
          value={values.typeId}
          options={typeOptions}
          onChange={(value) => setField("typeId", value)}
          createLabel="Nova categoria"
          onCreate={() => {
            setCreating("typeId");
            setNewChoiceName("");
          }}
        />
        <ChoiceMenu
          label="Prioridade"
          chosenClassName={PRIORITY_TEXT_CLASS[values.priority]}
          value={values.priority}
          options={priorityOptions}
          onChange={(value) => setField("priority", value as ItemFormValues["priority"])}
        />
      </div>

      {creating ? (
        <div className="flex items-center gap-1">
          <Input
            autoFocus
            type="text"
            maxLength={80}
            aria-label={creating === "groupId" ? "Nome da nova área" : "Nome da nova categoria"}
            placeholder={creating === "groupId" ? "Nova área" : "Nova categoria"}
            className="min-w-0 flex-1"
            value={newChoiceName}
            onChange={(event) => setNewChoiceName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") void createChoice(event);
              if (event.key === "Escape") {
                event.preventDefault();
                setCreating(null);
              }
            }}
          />
          <Button
            type="button"
            disabled={savingChoice || !newChoiceName.trim()}
            onClick={(event) => void createChoice(event)}
            aria-label="Criar"
            className="shrink-0 px-3"
          >
            {savingChoice ? <SpinnerIcon className="animate-spin" /> : <CheckIcon />}
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={() => setCreating(null)}
            aria-label="Cancelar criação"
            className="shrink-0 px-3"
          >
            <XIcon />
          </Button>
        </div>
      ) : null}

      <button
        type="button"
        aria-expanded={detailsOpen}
        onClick={() => setDetailsOpen((open) => !open)}
        className="text-ink-soft hover:text-ink flex min-h-8 cursor-pointer items-center gap-1 self-start px-1 text-[13px] font-medium"
      >
        {detailsOpen ? "Menos detalhes" : "Mais detalhes"}
        <ChevronDownIcon
          className={cn("size-3 transition-transform duration-100", detailsOpen && "rotate-180")}
        />
        {!detailsOpen && detailsPreview ? (
          <span className="text-ink ml-1.5 truncate font-normal">{detailsPreview}</span>
        ) : null}
      </button>

      {detailsOpen ? (
        <div className="flex flex-col gap-2.5">
          <div className="relative">
            <span
              aria-hidden="true"
              className="text-ink-soft pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[15px]"
            >
              R$
            </span>
            <Input
              type="text"
              inputMode="decimal"
              aria-label={isShopping ? "Preço de costume" : "Preço médio"}
              placeholder={isShopping ? "Preço de costume" : "Preço médio (ex: 149,90)"}
              className="pl-11"
              value={values.price}
              onChange={(event) => setField("price", event.target.value)}
            />
          </div>

          {/* Alvo de preço só na edição: no cadastro rápido ninguém sabe ainda. */}
          {isShopping || !showPriceTarget ? null : (
            <Input
              type="text"
              inputMode="decimal"
              aria-label="Compro se estiver abaixo de"
              placeholder="Compro se estiver abaixo de…"
              value={values.priceTarget}
              onChange={(event) => setField("priceTarget", event.target.value)}
            />
          )}

          {/* No mercado o arroz não é "de alguém" — é da casa. */}
          {isShopping ? null : (
            <WanterPicker
              wanters={wanters}
              value={values.wanterIds}
              onChange={(wanterIds) => setField("wanterIds", wanterIds)}
              onCreate={onCreateWanter}
            />
          )}

          {isShopping ? null : (
            <div className="flex gap-2">
              <Input
                type="text"
                inputMode="url"
                aria-label="Link"
                placeholder="Link da loja"
                className="min-w-0 flex-1"
                value={values.link}
                onChange={(event) => setField("link", event.target.value)}
                // Colar é o momento em que a busca automática compensa: ninguém cola
                // um link de produto sem querer os dados dele.
                onPaste={(event) => {
                  const pasted = event.clipboardData.getData("text");
                  if (pasted.startsWith("http")) void fillFromLink(pasted);
                }}
              />
              <Button
                type="button"
                variant="secondary"
                disabled={fetchingLink || !values.link.trim().startsWith("http")}
                onClick={() => void fillFromLink(values.link)}
                aria-label="Buscar dados do link"
                className="shrink-0 px-3"
              >
                {fetchingLink ? <SpinnerIcon className="animate-spin" /> : <SearchIcon />}
              </Button>
            </div>
          )}
          <Input
            type="text"
            aria-label="Nota"
            placeholder="Nota"
            value={values.note}
            onChange={(event) => setField("note", event.target.value)}
          />
        </div>
      ) : null}

      <div className="mt-0.5 flex gap-2">
        {onCancel ? (
          <Button type="button" variant="secondary" className="flex-1" onClick={onCancel}>
            Cancelar
          </Button>
        ) : null}
        <Button type="submit" className="flex-1 text-[15px]">
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
