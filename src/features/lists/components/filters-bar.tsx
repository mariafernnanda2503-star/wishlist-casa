"use client";

import { cn } from "@/shared/lib/cn";
import { PencilIcon } from "@/ui/icons";
import { Checkbox, MenuButton } from "@/ui/primitives";

/**
 * Cada dimensão guarda o que está marcado, como no filtro do Excel. `null` é
 * "tudo marcado" — sem filtro. O valor "" representa o item sem nada naquela
 * dimensão (sem área, sem categoria).
 */
export type Filters = {
  search: string;
  groupIds: string[] | null;
  typeIds: string[] | null;
  priorities: string[] | null;
};

export type FilterField = Exclude<keyof Filters, "search">;

export type FilterOption = { value: string; label: string };

export type FilterDimension = {
  field: FilterField;
  label: string;
  options: FilterOption[];
  /** Link no rodapé da caixinha ("Editar áreas"); ausente, não aparece. */
  edit?: { label: string; onClick: () => void };
};

export const NO_FILTERS: Filters = {
  search: "",
  groupIds: null,
  typeIds: null,
  priorities: null,
};

export function hasActiveFilter(filters: Filters): boolean {
  return filters.groupIds !== null || filters.typeIds !== null || filters.priorities !== null;
}

/** Marcado só um valor: é o que um item novo herda. Fora isso, nada. */
export function singleSelection(selected: string[] | null): string | null {
  return selected?.length === 1 ? (selected[0] ?? null) : null;
}

type FiltersBarProps = {
  dimensions: FilterDimension[];
  filters: Filters;
  onChange: (filters: Filters) => void;
};

/** Texto simples logo abaixo do nome da lista, como cabeçalho de tabela. */
export function FiltersBar({ dimensions, filters, onChange }: FiltersBarProps) {
  return (
    <div className="flex min-w-0 flex-1 items-center gap-4 overflow-x-auto px-1">
      {dimensions.map((dimension) => (
        <FilterMenu
          key={dimension.field}
          dimension={dimension}
          selected={filters[dimension.field]}
          onChange={(next) => onChange({ ...filters, [dimension.field]: next })}
        />
      ))}
      {hasActiveFilter(filters) ? (
        <button
          type="button"
          onClick={() => onChange({ ...NO_FILTERS, search: filters.search })}
          className="text-ink-soft hover:text-ink min-h-8 shrink-0 cursor-pointer text-[13px] whitespace-nowrap underline underline-offset-2"
        >
          Limpar
        </button>
      ) : null}
    </div>
  );
}

type FilterMenuProps = {
  dimension: FilterDimension;
  selected: string[] | null;
  onChange: (next: string[] | null) => void;
};

function FilterMenu({ dimension, selected, onChange }: FilterMenuProps) {
  const all = dimension.options.map((option) => option.value);
  const active = selected !== null;

  function toggle(value: string) {
    const current = selected ?? all;
    const next = current.includes(value)
      ? current.filter((entry) => entry !== value)
      : [...current, value];
    // Remarcar tudo volta a ser "sem filtro", não uma lista com todos.
    onChange(next.length === all.length ? null : next);
  }

  return (
    <div className="shrink-0">
      <MenuButton
        label={
          <span className="whitespace-nowrap">
            {dimension.label}
            {active ? ` · ${selected.length}` : ""}
          </span>
        }
        triggerClassName={cn(
          "min-h-8 gap-1 text-[13px] transition-colors duration-100 focus-visible:underline",
          active ? "text-accent font-semibold" : "text-ink-soft hover:text-ink font-medium",
        )}
        chevronClassName="size-3"
        menuClassName="scrollbar-themed overflow-y-auto"
        menuMinWidth={220}
      >
        {(close) => (
          <>
            <div role="group" aria-label={`Filtrar por ${dimension.label.toLowerCase()}`}>
              <Checkbox
                label="Selecionar tudo"
                checked={!active}
                onChange={() => onChange(active ? null : [])}
                className="border-line mb-1 min-h-10 border-b px-2.5 pb-1 text-[14px] font-medium"
              />
              {dimension.options.map((option) => (
                <Checkbox
                  key={option.value}
                  label={option.label}
                  checked={!active || selected.includes(option.value)}
                  onChange={() => toggle(option.value)}
                  className="hover:bg-surface min-h-10 rounded-[6px] px-2.5 text-[14px]"
                  labelClassName="truncate"
                />
              ))}
            </div>
            {dimension.edit ? (
              <button
                type="button"
                onClick={() => {
                  close();
                  dimension.edit?.onClick();
                }}
                className="border-line text-accent hover:bg-surface mt-1 flex min-h-10 w-full cursor-pointer items-center gap-2 rounded-[6px] border-t px-2.5 text-left text-[14px] font-medium"
              >
                <PencilIcon className="size-[14px]" />
                {dimension.edit.label}
              </button>
            ) : null}
          </>
        )}
      </MenuButton>
    </div>
  );
}
