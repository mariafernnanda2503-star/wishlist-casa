"use client";

import { useState } from "react";

import { cn } from "@/shared/lib/cn";
import { ChevronDownIcon, EyeIcon, EyeOffIcon } from "@/ui/icons";

import { formatPrice, type Totals } from "../../lib";

const LABEL = "text-ink-soft text-[10px] font-semibold tracking-[0.06em] uppercase";

type TotalsPanelProps = {
  totals: Totals;
  /** Clicar num grupo filtra a lista principal por ele e abre "Comprados". */
  onGroupClick: (groupId: string | null) => void;
};

/** Bolinhas, não "••••": o glifo de ponto muda de tamanho de fonte pra fonte e
 *  destoa do resto do texto. Bolinha é a mesma forma que a legenda já usa. */
function MaskedValue({ dotClassName }: { dotClassName: string }) {
  return (
    <span className="inline-flex items-center gap-1 align-middle">
      <span className="text-[13px] font-semibold">R$</span>
      <span className="inline-flex items-center gap-0.5">
        {Array.from({ length: 4 }, (_, index) => (
          <span key={index} className={cn("size-1 rounded-full", dotClassName)} />
        ))}
      </span>
    </span>
  );
}

export function TotalsPanel({ totals, onGroupClick }: TotalsPanelProps) {
  const [open, setOpen] = useState(false);
  // Escondido por padrão: o valor em si pesa menos que ver e cadastrar itens
  // — quem quiser confirmar o número pede, não recebe de graça toda vez.
  const [valuesVisible, setValuesVisible] = useState(false);
  const groupsWithValue = totals.byGroup.filter((group) => group.remaining > 0 || group.spent > 0);

  return (
    <section className="bg-surface shadow-control mb-3 rounded-[10px]">
      <div className="flex items-center justify-between gap-3 px-3 py-2">
        <div className="flex min-w-0 items-center gap-4">
          <div className="min-w-0">
            <span className={LABEL}>Falta</span>
            <strong className="text-jade ml-1.5 text-[13px] font-semibold tabular-nums">
              {valuesVisible ? (
                formatPrice(totals.remaining)
              ) : (
                <MaskedValue dotClassName="bg-jade/70" />
              )}
            </strong>
          </div>
          <div className="min-w-0">
            <span className={LABEL}>Gasto</span>
            <strong className="ml-1.5 text-[13px] font-semibold tabular-nums">
              {valuesVisible ? (
                formatPrice(totals.spent)
              ) : (
                <MaskedValue dotClassName="bg-ink-soft/70" />
              )}
            </strong>
          </div>
          {valuesVisible && totals.potentialSaving > 0 ? (
            <span className="text-ink-soft hidden text-[11px] sm:inline">
              economia de {formatPrice(totals.potentialSaving)}
            </span>
          ) : null}
        </div>

        <button
          type="button"
          onClick={() => setValuesVisible((current) => !current)}
          aria-label={valuesVisible ? "Ocultar valores" : "Mostrar valores"}
          aria-pressed={valuesVisible}
          className="text-ink-soft hover:text-ink -m-1 shrink-0 cursor-pointer p-1 transition-colors duration-100"
        >
          {valuesVisible ? <EyeOffIcon className="size-4" /> : <EyeIcon className="size-4" />}
        </button>
      </div>

      {groupsWithValue.length > 0 ? (
        <>
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen((current) => !current)}
            className="border-line text-ink-soft hover:text-ink focus-visible:shadow-control-focus flex w-full cursor-pointer items-center justify-center gap-1.5 border-t px-4 py-2 text-[12px] font-medium transition-colors duration-100 focus-visible:outline-none"
          >
            {open ? "Ocultar" : "Ver"} por área
            <ChevronDownIcon
              className={cn("size-3.5 transition-transform duration-100", open && "rotate-180")}
            />
          </button>

          {open ? (
            <div className="border-line border-t px-4">
              {/* Uma legenda só pro painel inteiro: a cor já é a mesma em toda
                  barra, não precisa repetir o rótulo linha a linha. */}
              <div className="text-ink-soft flex items-center gap-3 py-1.5 text-[10.5px] font-semibold tracking-[0.06em] uppercase">
                <span className="inline-flex items-center gap-1">
                  <span className="bg-jade size-1.5 rounded-full" />
                  Comprado
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="bg-danger size-1.5 rounded-full" />A comprar
                </span>
              </div>

              <ul className="divide-line divide-y">
                {groupsWithValue.map((group) => {
                  const groupTotal = group.spent + group.remaining;

                  return (
                    <li key={group.groupId ?? "sem-grupo"} className="py-2">
                      {/* Botão só pra dar foco pelo teclado/toque — o tooltip com
                      o valor exato aparece no hover ou nesse foco. */}
                      <button
                        type="button"
                        onClick={() => onGroupClick(group.groupId)}
                        className="group/bar hover:bg-surface-alt/60 focus-visible:shadow-control-focus relative -mx-1.5 -my-1 flex w-full cursor-pointer flex-col gap-1.5 rounded-[4px] px-1.5 py-1 text-left transition-colors duration-100 outline-none"
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="min-w-0 flex-1 truncate text-sm">{group.groupName}</span>
                          <span className="text-ink-soft shrink-0 text-[12px] font-semibold tabular-nums">
                            {group.acquiredCount} de {group.itemCount} itens
                          </span>
                        </div>

                        {/* Um traço por item, não uma barra contínua: com 2-4
                        itens por grupo, uma barra proporcional lisa engana
                        (o olho não separa 1/3 de 2/5) — o traço deixa contar. */}
                        <div className="flex h-1.5 w-full gap-0.5" aria-hidden="true">
                          {Array.from({ length: group.itemCount }, (_, index) => (
                            <span
                              key={index}
                              className={cn(
                                "h-full flex-1 rounded-[2px]",
                                index < group.acquiredCount ? "bg-jade" : "bg-danger",
                              )}
                            />
                          ))}
                        </div>

                        <span
                          role="tooltip"
                          className="bg-ink text-surface shadow-popover pointer-events-none absolute bottom-[calc(100%+6px)] left-1/2 z-20 -translate-x-1/2 rounded-[5px] px-2 py-1.5 text-[11.5px] font-medium whitespace-nowrap opacity-0 transition-opacity duration-100 group-hover/bar:opacity-100 group-focus-visible/bar:opacity-100"
                        >
                          {group.acquiredCount} de {group.itemCount}{" "}
                          {group.itemCount === 1 ? "item comprado" : "itens comprados"} ·{" "}
                          {formatPrice(group.spent)} de {formatPrice(groupTotal)}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}
        </>
      ) : null}
    </section>
  );
}
