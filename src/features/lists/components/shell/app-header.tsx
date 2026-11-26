"use client";

import Link from "next/link";

import { BrandLogo } from "@/ui/brand-logo";

import { type WorkspaceContext } from "../../types";
import { WorkspaceSwitcher } from "../workspace/workspace-switcher";

/** Topo de todas as telas: logo e espaço. */
export function AppHeader({ context }: { context: WorkspaceContext }) {
  return (
    <header className="bg-canvas sticky top-0 z-30 -mx-4 mb-3 px-4 pt-3 pb-2 max-sm:-mx-2.5 max-sm:px-2.5 max-sm:pt-2">
      <div className="bg-surface shadow-control flex h-14 items-center gap-2 rounded-[12px] pr-2 pl-3">
        <Link
          href={`/?espaco=${context.activeWorkspace.id}`}
          aria-label="WishListinha — início"
          className="flex shrink-0 items-center gap-2 transition-opacity duration-100 hover:opacity-80"
        >
          <BrandLogo priority className="size-8" />
          <span className="text-ink hidden text-[15px] font-semibold whitespace-nowrap sm:inline">
            WishListinha
          </span>
        </Link>
        <span aria-hidden="true" className="border-line hidden h-5 border-l sm:block" />
        <div className="flex min-w-0 flex-1">
          <WorkspaceSwitcher context={context} />
        </div>
      </div>
    </header>
  );
}
