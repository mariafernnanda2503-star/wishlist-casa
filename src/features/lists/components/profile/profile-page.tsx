"use client";

import { useState } from "react";

import { SignOutButton } from "@/features/auth/components";
import { ChevronRightIcon, UsersIcon } from "@/ui/icons";

import { type WorkspaceContext } from "../../types";
import { AppHeader } from "../shell/app-header";
import { BottomNav } from "../shell/bottom-nav";
import { MembersDialog } from "../workspace/members-dialog";

type ProfilePageProps = {
  context: WorkspaceContext;
  currentUserId: string;
  email: string | null;
};

/** Conta e espaço: o que saiu do topo para não disputar lugar com a lista. */
export function ProfilePage({ context, currentUserId, email }: ProfilePageProps) {
  const [membersOpen, setMembersOpen] = useState(false);

  const profile = context.profiles.find((entry) => entry.id === currentUserId);
  const name = profile?.display_name ?? email ?? "Você";

  return (
    <main className="mx-auto max-w-[920px] px-4 pb-28 max-sm:px-2.5">
      <AppHeader context={context} />

      <h1 className="text-ink mt-2 mb-3 px-1 text-[20px] font-semibold">Perfil</h1>

      <section className="bg-surface shadow-control mb-4 flex items-center gap-3 rounded-[12px] p-4">
        <span
          aria-hidden="true"
          className="bg-accent-soft text-accent flex size-12 shrink-0 items-center justify-center rounded-full text-[18px] font-semibold"
        >
          {name.trim().charAt(0).toUpperCase()}
        </span>
        <span className="min-w-0">
          <span className="text-ink block truncate text-[16px] font-semibold">{name}</span>
          {email && email !== name ? (
            <span className="text-ink-soft block truncate text-[13px]">{email}</span>
          ) : null}
        </span>
      </section>

      <h2 className="text-ink-soft mb-2 px-1 text-[12px] font-semibold tracking-[0.06em] uppercase">
        {context.activeWorkspace.name}
      </h2>
      <button
        type="button"
        onClick={() => setMembersOpen(true)}
        className="bg-surface shadow-control hover:shadow-control-hover focus-visible:shadow-control-focus active:shadow-control-active text-ink mb-6 flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-[12px] px-4 text-left text-[15px] font-medium transition-shadow duration-100 focus-visible:outline-none"
      >
        <UsersIcon className="text-ink-soft size-5" />
        <span className="flex-1">Participantes</span>
        <ChevronRightIcon className="text-ink-soft size-4" />
      </button>

      <SignOutButton />

      {membersOpen ? (
        <MembersDialog
          context={context}
          currentUserId={currentUserId}
          onClose={() => setMembersOpen(false)}
        />
      ) : null}

      <BottomNav workspaceId={context.activeWorkspace.id} />
    </main>
  );
}
