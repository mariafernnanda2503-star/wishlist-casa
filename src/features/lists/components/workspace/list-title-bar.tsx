"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type KeyboardEvent } from "react";

import { cn } from "@/shared/lib/cn";
import {
  ArrowLeftIcon,
  CartIcon,
  MoreIcon,
  PencilIcon,
  SearchIcon,
  TrashIcon,
  XIcon,
} from "@/ui/icons";
import {
  Button,
  Dialog,
  fieldClassName,
  iconActionBaseClassName,
  IconAction,
  MenuButton,
  NameDialog,
} from "@/ui/primitives";

import { useLists } from "../../hooks";
import { type ListContext } from "../../types";

export type ListSearch = {
  value: string;
  onChange: (value: string) => void;
  /** Enter no campo — quem usa decide se isso adiciona um item. */
  onSubmit: () => void;
  placeholder: string;
};

type ListTitleBarProps = {
  context: ListContext;
  search: ListSearch;
};

/**
 * Voltar para os cards, o nome da lista e as ferramentas dela. A lupa fica
 * aqui, ao lado do nome, para ficar claro que ela procura *nesta* lista.
 */
export function ListTitleBar({ context, search }: ListTitleBarProps) {
  const router = useRouter();
  const { renameList, deleteList, saving } = useLists(context.activeWorkspace.id);
  const [renaming, setRenaming] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [searching, setSearching] = useState(search.value !== "");

  const list = context.activeList;
  const home = `/?espaco=${context.activeWorkspace.id}`;

  async function onRename(name: string) {
    if (await renameList(list.id, name)) {
      setRenaming(false);
      router.refresh();
    }
  }

  async function onDelete() {
    if (!(await deleteList(list.id))) return;
    setConfirmingDelete(false);
    router.push(home);
    router.refresh();
  }

  function closeSearch() {
    setSearching(false);
    search.onChange("");
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      closeSearch();
    } else if (event.key === "Enter") {
      event.preventDefault();
      search.onSubmit();
    }
  }

  return (
    <div className="mb-3 flex h-11 items-center gap-2">
      {searching ? (
        <>
          <input
            type="search"
            autoFocus
            enterKeyHint="enter"
            aria-label={search.placeholder}
            placeholder={search.placeholder}
            value={search.value}
            onChange={(event) => search.onChange(event.target.value)}
            onKeyDown={handleKeyDown}
            className={cn(
              fieldClassName,
              "h-10 min-w-0 flex-1 py-0 [&::-webkit-search-cancel-button]:appearance-none",
            )}
          />
          <IconAction
            aria-label="Fechar busca"
            onClick={closeSearch}
            className="size-10 rounded-[8px]"
          >
            <XIcon className="size-4" />
          </IconAction>
        </>
      ) : (
        <>
          <Link
            href={home}
            aria-label="Voltar para as listas"
            className={`${iconActionBaseClassName} bg-surface text-ink-soft hover:text-ink size-10 shrink-0 rounded-[8px]`}
          >
            <ArrowLeftIcon className="size-[18px]" />
          </Link>

          <h1 className="text-ink flex min-w-0 flex-1 items-center gap-1.5 text-[18px] font-semibold">
            {list.kind === "shopping" ? <CartIcon className="text-ink-soft size-4" /> : null}
            <span className="truncate">{list.name}</span>
          </h1>

          <IconAction
            aria-label="Buscar ou adicionar item"
            onClick={() => setSearching(true)}
            className="size-10 rounded-[8px]"
          >
            <SearchIcon className="size-[18px]" />
          </IconAction>

          <MenuButton
            label={
              <span className="text-ink-soft hover:text-ink flex size-9 items-center justify-center">
                <MoreIcon className="size-5" />
                <span className="sr-only">Opções da lista</span>
              </span>
            }
            chevronClassName="hidden"
            menuMinWidth={200}
          >
            {(close) => (
              <>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    close();
                    setRenaming(true);
                  }}
                  className="popover-item inline-flex items-center gap-2"
                >
                  <PencilIcon className="size-3.5" />
                  Renomear lista
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    close();
                    setConfirmingDelete(true);
                  }}
                  className="popover-item text-danger inline-flex items-center gap-2"
                >
                  <TrashIcon className="size-3.5" />
                  Excluir lista
                </button>
              </>
            )}
          </MenuButton>
        </>
      )}

      {confirmingDelete ? (
        <Dialog
          title={`Excluir “${list.name}”?`}
          closeLabel="Cancelar"
          onClose={() => setConfirmingDelete(false)}
        >
          <p className="text-[14.5px] leading-relaxed">
            Todos os itens desta lista serão apagados, para todo mundo do espaço.{" "}
            <strong>Não dá para desfazer.</strong>
          </p>
          <div className="mt-4 flex gap-2">
            <Button
              type="button"
              variant="secondary"
              className="flex-1"
              onClick={() => setConfirmingDelete(false)}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              disabled={saving}
              className="flex-1"
              onClick={() => void onDelete()}
            >
              Excluir lista
            </Button>
          </div>
        </Dialog>
      ) : null}

      {renaming ? (
        <NameDialog
          title="Renomear lista"
          eyebrow={context.activeWorkspace.name}
          placeholder="Nome da lista"
          fieldLabel="Nome da lista"
          initialValue={list.name}
          submitLabel="Salvar"
          saving={saving}
          onSubmit={onRename}
          onClose={() => setRenaming(false)}
        />
      ) : null}
    </div>
  );
}
