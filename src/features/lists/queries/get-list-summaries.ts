import { logger } from "@/shared/lib/logger";
import { createClient } from "@/shared/lib/supabase/server";

import { isAcquired } from "../lib";
import { type List, type ListSummary, type Status } from "../types";

/**
 * Números dos cards da tela inicial, por lista. Nulo quando a consulta falha:
 * card sem número é melhor que "0 a comprar" mentindo.
 */
export async function getListSummaries(lists: List[]): Promise<Record<string, ListSummary> | null> {
  if (lists.length === 0) return {};

  const db = await createClient();
  const listIds = lists.map((list) => list.id);
  const shoppingIds = lists.filter((list) => list.kind === "shopping").map((list) => list.id);

  const [itemsRes, pricesRes, tripsRes] = await Promise.all([
    db
      .from("items")
      .select("id, list_id, status, price, quantity")
      .in("list_id", listIds)
      .is("deleted_at", null),
    db.from("item_price_summary").select("item_id, latest_price"),
    shoppingIds.length > 0
      ? db
          .from("shopping_trips")
          .select("id, list_id, shopped_at")
          .in("list_id", shoppingIds)
          .order("shopped_at", { ascending: false })
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (itemsRes.error || pricesRes.error || tripsRes.error) {
    logger.error("lists.summaries_failed", itemsRes.error ?? pricesRes.error ?? tripsRes.error);
    return null;
  }

  // A lista de idas vem da mais recente para a mais antiga: a primeira de
  // cada lista é a última ida.
  const lastTripByList = new Map<string, { id: string; shopped_at: string }>();
  for (const trip of tripsRes.data) {
    if (!lastTripByList.has(trip.list_id)) lastTripByList.set(trip.list_id, trip);
  }

  const tripIds = [...lastTripByList.values()].map((trip) => trip.id);
  const totalsRes =
    tripIds.length > 0
      ? await db.from("shopping_trip_totals").select("trip_id, total").in("trip_id", tripIds)
      : { data: [], error: null };

  if (totalsRes.error) {
    logger.error("lists.summaries_failed", totalsRes.error);
    return null;
  }

  const latestPrice = new Map(pricesRes.data.map((row) => [row.item_id, row.latest_price]));
  const tripTotal = new Map(totalsRes.data.map((row) => [row.trip_id, row.total]));

  const summaries: Record<string, ListSummary> = {};
  for (const list of lists) {
    const trip = lastTripByList.get(list.id);
    summaries[list.id] = {
      pendingCount: 0,
      acquiredCount: 0,
      remaining: 0,
      lastTrip: trip ? { shoppedAt: trip.shopped_at, total: tripTotal.get(trip.id) ?? null } : null,
    };
  }

  for (const item of itemsRes.data) {
    const summary = summaries[item.list_id];
    if (!summary) continue;
    const status = item.status as Status;

    if (status === "wanted") {
      summary.pendingCount += 1;
      // Mesma regra dos totais da lista: preço visto ganha da estimativa.
      const price = latestPrice.get(item.id) ?? item.price;
      if (price !== null) summary.remaining += price * item.quantity;
    } else if (isAcquired(status)) {
      summary.acquiredCount += 1;
    }
  }

  return summaries;
}
