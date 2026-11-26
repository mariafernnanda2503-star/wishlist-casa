"use client";

import { useMemo, useState, type KeyboardEvent } from "react";

import { cn } from "@/shared/lib/cn";
import { type SharedTarget } from "@/shared/lib/share-target";
import { PlusIcon } from "@/ui/icons";
import { Button } from "@/ui/primitives";

import { useListData } from "../hooks";
import { type TaxonomyTable } from "../hooks/use-taxonomies";
import {
  computeTotals,
  createNameLookup,
  DEFAULT_PRIORITY,
  isAcquired,
  normalizeText,
  PRIORITIES,
  PRIORITY_LABEL,
  PRIORITY_ORDER,
} from "../lib";
import {
  type Item,
  type ItemDraft,
  type ListContext,
  type ListData,
  type Priority,
} from "../types";

import {
  FiltersBar,
  hasActiveFilter,
  NO_FILTERS,
  singleSelection,
  type FilterDimension,
  type Filters,
} from "./filters-bar";
import { AddItemDialog } from "./items/add-item-panel";
import { ItemDetailsDrawer } from "./items/item-details-drawer";
import { ItemGrid } from "./items/item-grid";
import { ItemTable } from "./items/item-table";
import { ViewToggle, type ViewMode } from "./items/view-toggle";
import { AppHeader } from "./shell/app-header";
import { BottomNav } from "./shell/bottom-nav";
import { ShoppingBoard } from "./shopping/shopping-board";
import { Tag } from "./tag";
import { TaxonomyEditorDialog } from "./taxonomy-editor-dialog";
import { TotalsPanel } from "./wishlist/totals-panel";
import { ListTitleBar } from "./workspace/list-title-bar";

/** `null` é "tudo marcado"; "" casa com o item que não tem nada ali. */
function matches(selected: string[] | null, value: string | null) {
  return selected === null || selected.includes(value ?? "");
}

type ListTab = "shopping" | "purchased";

/**
 * As abas são as mesmas duas; muda o que elas querem dizer. No desejo,
 * "comprados" é o que saiu da lista para sempre. No mercado, é o carrinho da
 * ida de hoje — que volta a "a comprar" assim que a compra é fechada.
 */
const TAB_LABEL = {
  wishlist: { shopping: "A comprar", purchased: "Comprados" },
  shopping: { shopping: "A pegar", purchased: "No carrinho" },
} as const;

type ListPageProps = {
  initialData: ListData;
  context: ListContext;
  currentUserId: string;
  /** Veio de um compartilhamento — abre o cadastro já preenchido. */
  sharedDraft: SharedTarget | null;
};

export function ListPage({ initialData, context, currentUserId, sharedDraft }: ListPageProps) {
  const {
    items,
    groups,
    types,
    wanters,
    priceSummaries,
    createGroup,
    createType,
    createWanter,
    manageTaxonomy,
    reloadItems,
    addItem,
    updateItem,
    toggleStatus,
    updatePriority,
    deleteItem,
  } = useListData(initialData, context.activeList.id, context.activeWorkspace.id);

  const kind = context.activeList.kind;
  const isShopping = kind === "shopping";

  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>("table");
  const [activeTab, setActiveTab] = useState<ListTab>("shopping");
  // Chegou por compartilhamento: o cadastro já nasce aberto e preenchido.
  const [addOpen, setAddOpen] = useState(sharedDraft !== null);
  const [addName, setAddName] = useState("");
  const [editingTaxonomy, setEditingTaxonomy] = useState<TaxonomyTable | null>(null);

  const visibleItems = useMemo(() => {
    const search = normalizeText(filters.search.trim());
    return items.filter((item) => {
      if (!matches(filters.groupIds, item.group_id)) return false;
      if (!matches(filters.typeIds, item.type_id)) return false;
      if (!matches(filters.priorities, item.priority)) return false;
      if (search && !normalizeText(item.name).includes(search)) return false;
      return true;
    });
  }, [items, filters]);

  const pending = useMemo(
    () =>
      visibleItems
        .filter((item) => item.status === "wanted")
        .sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]),
    [visibleItems],
  );
  // Pago e recebido caem na mesma aba; o que separa os dois é o painel do item.
  // `archived` (desistimos) fica fora das duas de propósito.
  const purchased = useMemo(
    () => visibleItems.filter((item) => isAcquired(item.status)),
    [visibleItems],
  );
  const selectedItem = items.find((item) => item.id === selectedId) ?? null;

  const searchText = filters.search.trim();
  const searchKey = normalizeText(searchText);
  const noMatch = searchText !== "" && pending.length === 0 && purchased.length === 0;
  // Achar "arroz integral" não impede de adicionar "arroz": a sugestão some só
  // com o nome exato.
  const canQuickAdd =
    searchText !== "" &&
    ![...pending, ...purchased].some((item) => normalizeText(item.name.trim()) === searchKey);

  // Buscando, a aba vazia cede lugar à que tem resultado — o item pode estar
  // em "comprados" e a pessoa não precisa adivinhar onde procurar.
  const tabCount = { shopping: pending.length, purchased: purchased.length };
  const otherTab: ListTab = activeTab === "shopping" ? "purchased" : "shopping";
  const shownTab: ListTab =
    searchText !== "" && tabCount[activeTab] === 0 && tabCount[otherTab] > 0 ? otherTab : activeTab;

  const mine = wanters.flatMap((wanter) =>
    wanter.profile_id === currentUserId ? [wanter.id] : [],
  );

  // Só herda quando um único valor está marcado: com dois grupos marcados não
  // há como saber em qual o item novo deveria entrar.
  const inheritedGroup = singleSelection(filters.groupIds) || null;
  const inheritedType = singleSelection(filters.typeIds) || null;
  const inheritedPriority = singleSelection(filters.priorities) as Priority | null;

  /**
   * Item novo só com o nome. Herda o filtro de um valor só: quem está olhando a
   * Cozinha e adiciona "panela" quer a panela na Cozinha.
   */
  async function quickAdd() {
    if (!canQuickAdd) return;
    const draft: ItemDraft = {
      name: searchText,
      price: null,
      priceTarget: null,
      quantity: 1,
      unit: null,
      wanterIds: isShopping ? [] : mine,
      priority: inheritedPriority ?? DEFAULT_PRIORITY,
      link: null,
      note: null,
      groupId: inheritedGroup,
      typeId: inheritedType,
    };
    if (await addItem(draft)) {
      setFilters((current) => ({ ...current, search: "" }));
      setActiveTab("shopping");
    }
  }

  async function addFromDialog(draft: ItemDraft) {
    const added = await addItem(draft);
    if (added && addName) {
      setAddName("");
      setFilters((current) => ({ ...current, search: "" }));
    }
    return added;
  }

  // Os totais somam a lista inteira de propósito, não o resultado dos filtros:
  // "quanto falta para a casa" não muda porque alguém filtrou por cozinha.
  const totals = useMemo(
    () => computeTotals(items, groups, priceSummaries),
    [items, groups, priceSummaries],
  );

  const emptyMessage =
    hasActiveFilter(filters) || searchText !== ""
      ? "Nenhum item encontrado com esse filtro/busca."
      : "Nada por aqui ainda.";

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const nextTab = shownTab === "shopping" ? "purchased" : "shopping";
    setActiveTab(nextTab);
    requestAnimationFrame(() => document.getElementById(`${nextTab}-tab`)?.focus());
  }

  function handleDelete(id: string) {
    if (!window.confirm("Remover este item da lista?")) return;
    setSelectedId(null);
    void deleteItem(id);
  }

  /** Clicar num grupo no painel de totais filtra a lista por ele e mostra o
   *  que já foi comprado — é a pergunta que o clique ali está fazendo. */
  function handleGroupClick(groupId: string | null) {
    setFilters((current) => ({ ...current, groupIds: [groupId ?? ""] }));
    setActiveTab("purchased");
  }

  // Um mapa só, montado quando grupos, tipos ou pessoas mudam, servindo tabela,
  // grade e painel — antes cada um resolvia nome do seu jeito.
  const names = useMemo(() => createNameLookup(groups, types, wanters), [groups, types, wanters]);

  // "Sem área" (como o "(Vazias)" do Excel) só aparece quando existe item
  // assim — senão é uma opção que nunca filtra nada.
  const filterDimensions = useMemo((): FilterDimension[] => {
    const withEmpty = (
      options: { value: string; label: string }[],
      hasEmpty: boolean,
      label: string,
    ) => (hasEmpty ? [...options, { value: "", label }] : options);

    return [
      {
        field: "groupIds",
        label: "Área",
        options: withEmpty(
          groups.map((group) => ({ value: group.id, label: group.name })),
          items.some((item) => item.group_id === null),
          "Sem área",
        ),
        edit: { label: "Editar áreas", onClick: () => setEditingTaxonomy("item_groups") },
      },
      {
        field: "typeIds",
        label: "Categoria",
        options: withEmpty(
          types.map((type) => ({ value: type.id, label: type.name })),
          items.some((item) => item.type_id === null),
          "Sem categoria",
        ),
        edit: { label: "Editar categorias", onClick: () => setEditingTaxonomy("item_types") },
      },
      {
        field: "priorities",
        label: "Prioridade",
        options: PRIORITIES.map((priority) => ({
          value: priority,
          label: PRIORITY_LABEL[priority],
        })),
      },
    ];
  }, [groups, types, items]);

  const taxonomyEditor = useMemo(() => {
    if (!editingTaxonomy) return null;
    const isGroup = editingTaxonomy === "item_groups";
    const usage: Record<string, number> = {};
    for (const item of items) {
      const id = isGroup ? item.group_id : item.type_id;
      if (id) usage[id] = (usage[id] ?? 0) + 1;
    }
    return { isGroup, usage, actions: manageTaxonomy(editingTaxonomy) };
  }, [editingTaxonomy, items, manageTaxonomy]);

  async function archiveTaxonomy(id: string) {
    if (!taxonomyEditor) return false;
    const done = await taxonomyEditor.actions.archive(id);
    if (done) {
      // O filtro que apontava para ela deixaria a lista vazia sem explicar por quê.
      const field = taxonomyEditor.isGroup ? "groupIds" : "typeIds";
      setFilters((current) => ({ ...current, [field]: null }));
      await reloadItems();
    }
    return done;
  }

  const tableProps = {
    names,
    emptyMessage,
    onOpen: setSelectedId,
    onToggleStatus: (item: Item) => void toggleStatus(item),
    onChangePriority: (id: string, priority: Priority) => void updatePriority(id, priority),
  };

  return (
    <main className="mx-auto max-w-[920px] px-4 pb-28 max-sm:px-2.5">
      <AppHeader context={context} />

      <ListTitleBar
        context={context}
        search={{
          value: filters.search,
          onChange: (search) => setFilters((current) => ({ ...current, search })),
          onSubmit: () => {
            if (noMatch) void quickAdd();
          },
          placeholder: isShopping ? "Buscar ou adicionar à compra" : "Buscar ou adicionar item",
        }}
      />

      <div className="-mt-2 mb-3 flex items-center gap-2">
        <FiltersBar dimensions={filterDimensions} filters={filters} onChange={setFilters} />
        <ViewToggle value={viewMode} onChange={setViewMode} />
      </div>

      {canQuickAdd ? (
        <div className="mb-3 flex gap-2">
          <Button
            type="button"
            onClick={() => void quickAdd()}
            className="inline-flex min-h-11 min-w-0 flex-1 items-center gap-2 text-left text-[14.5px]"
          >
            <PlusIcon className="size-4" />
            <span className="truncate">
              Adicionar “{searchText}”{inheritedGroup ? ` em ${names.group(inheritedGroup)}` : ""}
            </span>
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              setAddName(searchText);
              setAddOpen(true);
            }}
            aria-label="Adicionar com detalhes"
            className="min-h-11 shrink-0 text-[13.5px]"
          >
            Detalhes
          </Button>
        </div>
      ) : null}

      {isShopping ? (
        <ShoppingBoard
          listId={context.activeList.id}
          items={items}
          profiles={context.profiles}
          currentUserId={currentUserId}
          onTripClosed={() => void reloadItems()}
        />
      ) : null}

      {addOpen ? (
        <AddItemDialog
          groups={groups}
          types={types}
          wanters={wanters}
          kind={kind}
          currentUserId={currentUserId}
          onAdd={addFromDialog}
          initialName={addName}
          onCreateGroup={createGroup}
          onCreateType={createType}
          onCreateWanter={createWanter}
          sharedDraft={sharedDraft}
          onClose={() => {
            setAddOpen(false);
            setAddName("");
          }}
        />
      ) : null}

      <div className="mb-3 flex items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label="Itens da lista"
          className="bg-surface-alt shadow-control inline-flex items-center gap-1 rounded-[8px] p-1"
        >
          <button
            type="button"
            id="shopping-tab"
            role="tab"
            aria-selected={shownTab === "shopping"}
            aria-controls="shopping-panel"
            tabIndex={shownTab === "shopping" ? 0 : -1}
            onClick={() => setActiveTab("shopping")}
            onKeyDown={handleTabKeyDown}
            className={cn(
              "focus-visible:shadow-control-focus inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-[6px] px-2.5 py-1 text-[13.5px] font-medium whitespace-nowrap transition-[background-color,color,box-shadow] duration-100 focus-visible:outline-none",
              shownTab === "shopping"
                ? "bg-surface text-ink shadow-tab-active"
                : "text-ink-soft hover:bg-surface hover:text-ink",
            )}
          >
            {TAB_LABEL[kind].shopping}
            <Tag className="bg-priority-media-soft text-priority-media">{pending.length}</Tag>
          </button>
          <button
            type="button"
            id="purchased-tab"
            role="tab"
            aria-selected={shownTab === "purchased"}
            aria-controls="purchased-panel"
            tabIndex={shownTab === "purchased" ? 0 : -1}
            onClick={() => setActiveTab("purchased")}
            onKeyDown={handleTabKeyDown}
            className={cn(
              "focus-visible:shadow-control-focus inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-[6px] px-2.5 py-1 text-[13.5px] font-medium whitespace-nowrap transition-[background-color,color,box-shadow] duration-100 focus-visible:outline-none",
              shownTab === "purchased"
                ? "bg-surface text-ink shadow-tab-active"
                : "text-ink-soft hover:bg-surface hover:text-ink",
            )}
          >
            {TAB_LABEL[kind].purchased}
            <Tag className="bg-success-soft text-success">{purchased.length}</Tag>
          </button>
        </div>

        <button
          type="button"
          aria-haspopup="dialog"
          onClick={() => setAddOpen(true)}
          className="bg-accent-soft text-accent hover:bg-accent hover:text-on-accent focus-visible:shadow-control-focus inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full pr-3.5 pl-3 text-[13.5px] font-semibold transition-colors duration-100 focus-visible:outline-none"
        >
          <PlusIcon className="size-4" />
          Adicionar
        </button>
      </div>

      <section
        id="shopping-panel"
        role="tabpanel"
        aria-labelledby="shopping-tab"
        hidden={shownTab !== "shopping"}
      >
        {viewMode === "table" ? (
          <ItemTable items={pending} {...tableProps} />
        ) : (
          <ItemGrid items={pending} {...tableProps} />
        )}
      </section>

      <section
        id="purchased-panel"
        role="tabpanel"
        aria-labelledby="purchased-tab"
        hidden={shownTab !== "purchased"}
      >
        {viewMode === "table" ? (
          <ItemTable items={purchased} {...tableProps} />
        ) : (
          <ItemGrid items={purchased} {...tableProps} />
        )}
      </section>

      {isShopping ? null : <TotalsPanel totals={totals} onGroupClick={handleGroupClick} />}

      {taxonomyEditor ? (
        <TaxonomyEditorDialog
          title={taxonomyEditor.isGroup ? "Áreas" : "Categorias"}
          noun={taxonomyEditor.isGroup ? "área" : "categoria"}
          emptyLabel={taxonomyEditor.isGroup ? "Sem área" : "Sem categoria"}
          entries={taxonomyEditor.isGroup ? groups : types}
          usage={taxonomyEditor.usage}
          onCreate={taxonomyEditor.isGroup ? createGroup : createType}
          onRename={taxonomyEditor.actions.rename}
          onArchive={archiveTaxonomy}
          onClose={() => setEditingTaxonomy(null)}
        />
      ) : null}

      {selectedItem ? (
        <ItemDetailsDrawer
          item={selectedItem}
          groups={groups}
          types={types}
          wanters={wanters}
          kind={kind}
          profiles={context.profiles}
          currentUserId={currentUserId}
          onClose={() => setSelectedId(null)}
          onSave={updateItem}
          onCreateGroup={createGroup}
          onCreateType={createType}
          onCreateWanter={createWanter}
          onDelete={() => handleDelete(selectedItem.id)}
        />
      ) : null}

      <BottomNav workspaceId={context.activeWorkspace.id} />
    </main>
  );
}
