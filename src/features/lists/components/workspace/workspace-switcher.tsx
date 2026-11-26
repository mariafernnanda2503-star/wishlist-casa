"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { cn } from "@/shared/lib/cn";
import { CheckIcon, PencilIcon, PlusIcon, TrashIcon } from "@/ui/icons";
import { Button, Dialog, MenuButton, NameDialog } from "@/ui/primitives";

import { useWorkspaces } from "../../hooks";
import { type WorkspaceContext } from "../../types";

type Editor = "create" | "rename" | "delete" | null;

/** Cada espaço é uma "casa": participantes próprios e listas próprias. */
export function WorkspaceSwitcher({ context }: { context: WorkspaceContext }) {
  const router = useRouter();
  const { createWorkspace, renameWorkspace, deleteWorkspace, saving } = useWorkspaces();
  const [editor, setEditor] = useState<Editor>(null);

  const isOwner = context.role === "owner";
  // O app sempre abre num espaço: o último não sai, só renomeia.
  const canDelete = isOwner && context.workspaces.length > 1;

  async function onDelete() {
    const current = context.activeWorkspace.id;
    if (!(await deleteWorkspace(current))) return;
    setEditor(null);
    const next = context.workspaces.find((workspace) => workspace.id !== current);
    router.push(next ? `/?espaco=${next.id}` : "/");
    router.refresh();
  }

  async function onSubmit(name: string) {
    if (editor === "create") {
      const listId = await createWorkspace(name);
      if (!listId) return;
      setEditor(null);
      router.push(`/?lista=${listId}`);
      return;
    }

    if (await renameWorkspace(context.activeWorkspace.id, name)) {
      setEditor(null);
      router.refresh();
    }
  }

  return (
    <>
      <MenuButton
        label={<span className="truncate">{context.activeWorkspace.name}</span>}
        triggerClassName="text-ink hover:text-accent focus-visible:text-accent min-h-10 gap-1.5 text-[16px] font-semibold"
        chevronClassName="text-ink-soft size-3.5"
        menuClassName="min-w-[220px]"
      >
        {(close) => (
          <>
            {context.workspaces.map((workspace) => {
              const ativo = workspace.id === context.activeWorkspace.id;
              return (
                <button
                  key={workspace.id}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    close();
                    // Sem lista no endereço: o servidor resolve a primeira do
                    // espaço, que pode ser qualquer uma.
                    if (!ativo) router.push(`/?espaco=${workspace.id}`);
                  }}
                  className={cn(
                    "popover-item inline-flex items-center gap-2",
                    ativo && "text-jade font-semibold",
                  )}
                >
                  <CheckIcon className={cn("size-3", !ativo && "opacity-0")} />
                  {workspace.name}
                </button>
              );
            })}

            <hr className="border-line my-1" />

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                close();
                setEditor("create");
              }}
              className="popover-item text-jade inline-flex items-center gap-2 font-medium"
            >
              <PlusIcon className="size-3.5" />
              Novo espaço
            </button>
            {isOwner ? (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  close();
                  setEditor("rename");
                }}
                className="popover-item inline-flex items-center gap-2"
              >
                <PencilIcon className="size-3.5" />
                Renomear este espaço
              </button>
            ) : null}
            {canDelete ? (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  close();
                  setEditor("delete");
                }}
                className="popover-item text-danger inline-flex items-center gap-2"
              >
                <TrashIcon className="size-3.5" />
                Excluir este espaço
              </button>
            ) : null}
          </>
        )}
      </MenuButton>

      {editor === "delete" ? (
        <Dialog
          title={`Excluir “${context.activeWorkspace.name}”?`}
          closeLabel="Cancelar"
          onClose={() => setEditor(null)}
        >
          <p className="text-[14.5px] leading-relaxed">
            {context.lists.length === 0
              ? "O espaço não tem listas."
              : context.lists.length === 1
                ? "A lista deste espaço e todos os itens dela serão apagados."
                : `As ${context.lists.length} listas deste espaço e todos os itens delas serão apagados.`}{" "}
            Os participantes perdem o acesso. <strong>Não dá para desfazer.</strong>
          </p>
          <div className="mt-4 flex gap-2">
            <Button
              type="button"
              variant="secondary"
              className="flex-1"
              onClick={() => setEditor(null)}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              disabled={saving}
              className="flex-1"
              onClick={() => void onDelete()}
            >
              Excluir espaço
            </Button>
          </div>
        </Dialog>
      ) : null}

      {editor === "create" || editor === "rename" ? (
        <NameDialog
          title={editor === "create" ? "Novo espaço" : "Renomear espaço"}
          placeholder="Ex: Casa da praia, Família Oshan"
          fieldLabel="Nome do espaço"
          initialValue={editor === "rename" ? context.activeWorkspace.name : ""}
          hint={
            editor === "create"
              ? "Um espaço novo começa só com você e uma lista vazia. Convide gente depois em Perfil > Participantes."
              : undefined
          }
          submitLabel={editor === "create" ? "Criar" : "Salvar"}
          saving={saving}
          onSubmit={onSubmit}
          onClose={() => setEditor(null)}
        />
      ) : null}
    </>
  );
}
