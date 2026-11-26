"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { cn } from "@/shared/lib/cn";
import { CartIcon, ChevronRightIcon, HeartIcon, PlusIcon } from "@/ui/icons";
import { Button } from "@/ui/primitives";

import { useLists } from "../../hooks";
import { formatPrice } from "../../lib";
import { type List, type ListKind, type ListSummary, type WorkspaceContext } from "../../types";
import { AppHeader } from "../shell/app-header";
import { BottomNav } from "../shell/bottom-nav";

import { CreateListDialog } from "./create-list-dialog";

// Fuso fixo: o card renderiza no servidor (UTC) e de novo no navegador, e perto
// da meia-noite as duas datas divergiriam.
const dateFormatter = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  timeZone: "America/Sao_Paulo",
});

type HomePageProps = {
  context: WorkspaceContext;
  /** Nulo quando a consulta falhou — os cards aparecem sem números. */
  summaries: Record<string, ListSummary> | null;
  currentUserId: string;
};

/** Tela inicial do espaço: uma lista por card. */
export function HomePage({ context, summaries, currentUserId }: HomePageProps) {
  const router = useRouter();
  const { createList, saving } = useLists(context.activeWorkspace.id);
  const [creating, setCreating] = useState(false);

  async function onCreate(name: string, kind: ListKind) {
    const id = await createList(name, kind);
    if (!id) return;
    setCreating(false);
    router.push(`/?lista=${id}`);
  }

  const empty = context.lists.length === 0;
  const firstName = context.profiles
    .find((profile) => profile.id === currentUserId)
    ?.display_name.trim()
    .split(/\s+/)[0];

  return (
    <main className="mx-auto max-w-[920px] px-4 pb-28 max-sm:px-2.5">
      <AppHeader context={context} />

      {/* "Olá" e não "Bem-vindo(a)": a mesma tela serve a quem divide o espaço. */}
      <p className="text-ink mt-3 px-1 text-[24px] leading-tight font-semibold">
        Olá{firstName ? `, ${firstName}` : ""}!
      </p>
      <div className="mt-5 mb-2.5 flex items-center justify-between gap-3 px-1">
        <h1 className="text-ink-soft text-[13px] font-semibold tracking-[0.06em] uppercase">
          Minhas listas
        </h1>
        <Button
          type="button"
          onClick={() => setCreating(true)}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-full pr-3.5 pl-3 text-[13.5px]"
        >
          <PlusIcon className="size-4" />
          Nova lista
        </Button>
      </div>

      {empty ? (
        <p className="text-ink-soft px-1 text-[14.5px]">
          Ainda não tem nenhuma lista em{" "}
          <strong className="text-ink">{context.activeWorkspace.name}</strong>.
        </p>
      ) : (
        <ul className="grid gap-2.5 sm:grid-cols-2">
          {context.lists.map((list) => (
            <li key={list.id}>
              <ListCard list={list} summary={summaries?.[list.id] ?? null} />
            </li>
          ))}
        </ul>
      )}

      {creating ? (
        <CreateListDialog
          workspaceName={context.activeWorkspace.name}
          saving={saving}
          onSubmit={onCreate}
          onClose={() => setCreating(false)}
        />
      ) : null}

      <BottomNav workspaceId={context.activeWorkspace.id} />
    </main>
  );
}

function ListCard({ list, summary }: { list: List; summary: ListSummary | null }) {
  const shopping = list.kind === "shopping";
  const Icon = shopping ? CartIcon : HeartIcon;

  return (
    <Link
      href={`/?lista=${list.id}`}
      className="bg-surface shadow-control hover:shadow-control-hover focus-visible:shadow-control-focus active:shadow-control-active flex items-center gap-3 rounded-[12px] p-3.5 transition-shadow duration-100 focus-visible:outline-none"
    >
      <span
        className={cn(
          "flex size-11 shrink-0 items-center justify-center rounded-[10px]",
          shopping ? "bg-jade-soft text-jade" : "bg-accent-soft text-accent",
        )}
      >
        <Icon className="size-5" />
      </span>

      <span className="min-w-0 flex-1">
        <span className="text-ink block truncate text-[15.5px] font-semibold">{list.name}</span>
        {summary ? (
          <span className="text-ink-soft mt-0.5 block truncate text-[13px]">
            {shopping ? <ShoppingMeta summary={summary} /> : <WishlistMeta summary={summary} />}
          </span>
        ) : null}
      </span>

      <ChevronRightIcon className="text-ink-soft size-4" />
    </Link>
  );
}

function WishlistMeta({ summary }: { summary: ListSummary }) {
  return (
    <>
      {summary.pendingCount} a comprar
      {summary.remaining > 0 ? (
        <>
          {" · "}
          <span className="text-ink font-medium">{formatPrice(summary.remaining)}</span>
        </>
      ) : null}
      {summary.acquiredCount > 0 ? ` · ${summary.acquiredCount} comprados` : null}
    </>
  );
}

function ShoppingMeta({ summary }: { summary: ListSummary }) {
  const trip = summary.lastTrip;
  return (
    <>
      {summary.pendingCount} a pegar
      {" · "}
      {trip ? (
        <>
          última ida {dateFormatter.format(new Date(trip.shoppedAt))}
          {trip.total !== null ? (
            <>
              {" · "}
              <span className="text-ink font-medium">{formatPrice(trip.total)}</span>
            </>
          ) : null}
        </>
      ) : (
        "nenhuma ida ainda"
      )}
    </>
  );
}
