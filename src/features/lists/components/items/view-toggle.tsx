"use client";

import { cn } from "@/shared/lib/cn";
import { GridIcon, TableIcon } from "@/ui/icons";

export type ViewMode = "table" | "grid";

const MODES = [
  { mode: "table", label: "Visualização em lista", icon: TableIcon },
  { mode: "grid", label: "Visualização em grade", icon: GridIcon },
] as const;

/** Dois ícones discretos, na mesma linha dos filtros. */
export function ViewToggle({
  value,
  onChange,
}: {
  value: ViewMode;
  onChange: (mode: ViewMode) => void;
}) {
  return (
    <div role="group" aria-label="Visualização dos itens" className="flex shrink-0 items-center">
      {MODES.map(({ mode, label, icon: Icon }) => (
        <button
          key={mode}
          type="button"
          title={label}
          aria-label={label}
          aria-pressed={value === mode}
          onClick={() => onChange(mode)}
          className={cn(
            "focus-visible:shadow-control-focus inline-flex size-8 cursor-pointer items-center justify-center rounded-[6px] transition-colors duration-100 focus-visible:outline-none",
            value === mode ? "bg-accent-soft text-accent" : "text-ink-soft hover:text-ink",
          )}
        >
          <Icon className="size-[15px]" />
        </button>
      ))}
    </div>
  );
}
