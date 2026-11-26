"use client";

import { useState, type FormEvent } from "react";

import { cn } from "@/shared/lib/cn";
import { CheckIcon, PencilIcon, PlusIcon, TrashIcon, XIcon } from "@/ui/icons";
import { Button, Dialog, Input } from "@/ui/primitives";

type Entry = { id: string; name: string };

type TaxonomyEditorDialogProps = {
  /** "Áreas", "Categorias". */
  title: string;
  /** No singular e minúsculo: "área", "categoria". */
  noun: string;
  /** Rótulo de quem fica sem: "Sem área". */
  emptyLabel: string;
  entries: Entry[];
  /** Quantos itens desta lista usam cada um — avisa antes de excluir. */
  usage: Record<string, number>;
  onCreate: (name: string) => Promise<string | null>;
  onRename: (id: string, name: string) => Promise<boolean>;
  onArchive: (id: string) => Promise<boolean>;
  onClose: () => void;
};

const rowActionClassName =
  "text-ink-soft hover:text-ink focus-visible:shadow-control-focus inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-[6px] transition-colors duration-100 focus-visible:outline-none";

/**
 * Onde se cria, renomeia e exclui área ou categoria. Abre pelo próprio filtro,
 * que é onde a pessoa enxerga a lista delas.
 */
export function TaxonomyEditorDialog({
  title,
  noun,
  emptyLabel,
  entries,
  usage,
  onCreate,
  onRename,
  onArchive,
  onClose,
}: TaxonomyEditorDialogProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [newName, setNewName] = useState("");
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    try {
      await action();
    } finally {
      setBusy(false);
    }
  }

  function startEditing(entry: Entry) {
    setConfirmingId(null);
    setEditingId(entry.id);
    setDraftName(entry.name);
  }

  async function saveRename(event: FormEvent<HTMLFormElement>, id: string) {
    event.preventDefault();
    await run(async () => {
      if (await onRename(id, draftName)) setEditingId(null);
    });
  }

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!newName.trim()) return;
    await run(async () => {
      if (await onCreate(newName)) setNewName("");
    });
  }

  return (
    <Dialog title={title} closeLabel="Fechar" onClose={onClose}>
      {entries.length === 0 ? (
        <p className="text-ink-soft mb-3 text-[14px]">Nenhuma {noun} ainda.</p>
      ) : (
        <ul className="divide-line mb-3 divide-y">
          {entries.map((entry) => {
            const count = usage[entry.id] ?? 0;

            if (editingId === entry.id) {
              return (
                <li key={entry.id} className="py-1.5">
                  <form
                    onSubmit={(event) => void saveRename(event, entry.id)}
                    className="flex items-center gap-1"
                  >
                    <Input
                      autoFocus
                      type="text"
                      maxLength={80}
                      aria-label={`Novo nome de ${entry.name}`}
                      value={draftName}
                      onChange={(event) => setDraftName(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Escape") {
                          event.preventDefault();
                          event.stopPropagation();
                          setEditingId(null);
                        }
                      }}
                      className="min-w-0 flex-1"
                    />
                    <button
                      type="submit"
                      disabled={busy || !draftName.trim()}
                      aria-label="Salvar nome"
                      className={cn(rowActionClassName, "text-accent hover:text-accent")}
                    >
                      <CheckIcon className="size-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="Cancelar"
                      onClick={() => setEditingId(null)}
                      className={rowActionClassName}
                    >
                      <XIcon className="size-4" />
                    </button>
                  </form>
                </li>
              );
            }

            if (confirmingId === entry.id) {
              return (
                <li key={entry.id} className="flex items-center gap-2 py-2">
                  <p className="min-w-0 flex-1 text-[13.5px] leading-snug">
                    Excluir <strong>{entry.name}</strong>?
                    {count > 0 ? (
                      <span className="text-ink-soft block text-[12.5px]">
                        {count === 1 ? "1 item fica" : `${count} itens ficam`} como “{emptyLabel}”.
                      </span>
                    ) : null}
                  </p>
                  <Button
                    type="button"
                    variant="secondary"
                    className="min-h-9 px-3 text-[13px]"
                    onClick={() => setConfirmingId(null)}
                  >
                    Não
                  </Button>
                  <Button
                    type="button"
                    disabled={busy}
                    className="min-h-9 px-3 text-[13px]"
                    onClick={() =>
                      void run(async () => {
                        if (await onArchive(entry.id)) setConfirmingId(null);
                      })
                    }
                  >
                    Excluir
                  </Button>
                </li>
              );
            }

            return (
              <li key={entry.id} className="flex items-center gap-1 py-1">
                <span className="min-w-0 flex-1 truncate text-[14.5px]">{entry.name}</span>
                {count > 0 ? (
                  <span className="text-ink-soft shrink-0 pr-1 text-[12.5px] tabular-nums">
                    {count} {count === 1 ? "item" : "itens"}
                  </span>
                ) : null}
                <button
                  type="button"
                  aria-label={`Renomear ${entry.name}`}
                  onClick={() => startEditing(entry)}
                  className={rowActionClassName}
                >
                  <PencilIcon className="size-[15px]" />
                </button>
                <button
                  type="button"
                  aria-label={`Excluir ${entry.name}`}
                  onClick={() => {
                    setEditingId(null);
                    setConfirmingId(entry.id);
                  }}
                  className={cn(rowActionClassName, "hover:text-danger")}
                >
                  <TrashIcon className="size-[15px]" />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <form onSubmit={(event) => void handleCreate(event)} className="flex items-center gap-2">
        <Input
          type="text"
          maxLength={80}
          placeholder={`Nova ${noun}`}
          aria-label={`Nome da nova ${noun}`}
          value={newName}
          onChange={(event) => setNewName(event.target.value)}
          className="min-w-0 flex-1"
        />
        <Button
          type="submit"
          disabled={busy || !newName.trim()}
          className="shrink-0 gap-1 px-3 whitespace-nowrap"
          aria-label={`Adicionar ${noun}`}
        >
          <PlusIcon className="size-4" />
          Adicionar
        </Button>
      </form>
    </Dialog>
  );
}
