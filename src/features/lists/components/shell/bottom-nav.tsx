"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/shared/lib/cn";
import { HomeIcon, UserIcon } from "@/ui/icons";

/** Barra fixa embaixo, ao alcance do polegar. O espaço vai junto no endereço. */
export function BottomNav({ workspaceId }: { workspaceId: string }) {
  const pathname = usePathname();

  const tabs = [
    { href: `/?espaco=${workspaceId}`, label: "Início", icon: HomeIcon, active: pathname === "/" },
    {
      href: `/perfil?espaco=${workspaceId}`,
      label: "Perfil",
      icon: UserIcon,
      active: pathname.startsWith("/perfil"),
    },
  ];

  return (
    <nav
      aria-label="Navegação principal"
      className="bg-surface border-line fixed inset-x-0 bottom-0 z-30 border-t pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="mx-auto grid h-16 max-w-[920px] grid-cols-2">
        {tabs.map(({ href, label, icon: Icon, active }) => (
          <li key={label}>
            <Link
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex h-full flex-col items-center justify-center gap-1 text-[12px] font-medium transition-colors duration-100",
                active ? "text-accent" : "text-ink-soft hover:text-ink",
              )}
            >
              <Icon className="size-[22px]" />
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
