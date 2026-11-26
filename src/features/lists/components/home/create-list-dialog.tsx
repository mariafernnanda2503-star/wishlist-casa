"use client";

import { useState, type FormEvent } from "react";

import { cn } from "@/shared/lib/cn";
import { CartIcon, HeartIcon } from "@/ui/icons";
import { Button, Dialog, fieldLabelClassName, Input } from "@/ui/primitives";

import { type ListKind } from "../../types";

type KindOption = {
  kind: ListKind;
  label: string;
  hint: string;
  placeholder: string;
  icon: typeof HeartIcon;
};

const KINDS: [KindOption, KindOption] = [
  {
    kind: "wishlist",
    label: "Desejos",
    hint: "Comprou, sai da lista.",
    placeholder: "Ex: Reforma do banheiro",
    icon: HeartIcon,
  },
  {
    kind: "shopping",
    label: "Compras",
    hint: "Fechou a ida ao mercado, a lista volta para a próxima.",
    placeholder: "Ex: Mercado da semana",
    icon: CartIcon,
  },
];

type CreateListDialogProps = {
  workspaceName: string;
  saving: boolean;
  onSubmit: (name: string, kind: ListKind) => void | Promise<void>;
  onClose: () => void;
};

/** Um botão só para criar lista; o tipo é escolhido aqui dentro. */
export function CreateListDialog({
  workspaceName,
  saving,
  onSubmit,
  onClose,
}: CreateListDialogProps) {
  const [name, setName] = useState("");
  const [kind, setKind] = useState<ListKind>("wishlist");
  const selected = KINDS.find((entry) => entry.kind === kind) ?? KINDS[0];

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await onSubmit(name, kind);
  }

  return (
    <Dialog title="Nova lista" eyebrow={workspaceName} closeLabel="Fechar" onClose={onClose}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div>
          <span className={fieldLabelClassName}>Nome</span>
          <Input
            autoFocus
            type="text"
            maxLength={80}
            placeholder={selected.placeholder}
            aria-label="Nome da lista"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </div>

        <fieldset>
          <legend className={fieldLabelClassName}>Tipo</legend>
          <div className="grid grid-cols-2 gap-2">
            {KINDS.map(({ kind: value, label, icon: Icon }) => (
              <button
                key={value}
                type="button"
                aria-pressed={kind === value}
                onClick={() => setKind(value)}
                className={cn(
                  "shadow-control focus-visible:shadow-control-focus flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-[10px] border-2 text-[14.5px] font-medium transition-colors duration-100 focus-visible:outline-none",
                  kind === value
                    ? "border-accent bg-accent-soft text-accent"
                    : "bg-surface text-ink-soft hover:text-ink border-transparent",
                )}
              >
                <Icon className="size-[18px]" />
                {label}
              </button>
            ))}
          </div>
          <p className="text-ink-soft mt-1.5 text-[12.5px]">{selected.hint}</p>
        </fieldset>

        <div className="flex gap-2">
          <Button type="button" variant="secondary" className="min-h-11 flex-1" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" disabled={saving || !name.trim()} className="min-h-11 flex-1">
            {saving ? "Criando..." : "Criar"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
