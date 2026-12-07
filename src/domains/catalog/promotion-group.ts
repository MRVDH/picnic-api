import { RawRecord, asString, recordOf } from "../../raw";
import type { PromotionGroup } from "./types";

/** The group id in a deep link to a promotion group page: `app.picnic://store/page;id=promo-group-deep-dive,promo_group_id=<id>`. */
const PROMOTION_GROUP_ID = /[;,]promo_group_id=([^,&;]+)/;

/** The id of the promotion group a deep link opens, or `null` when it opens none. */
export const promotionGroupIdOf = (deeplink: string | null): string | null => PROMOTION_GROUP_ID.exec(deeplink ?? "")?.[1] ?? null;

/**
 * Reads a promotion group list item (`promo-group-list-item`) of an RSC page. The promotion is the
 * item's badge, or else what its accessibility label says after the name ("Vivera 2 voor €5").
 */
export function readRscGroup(item: RawRecord): PromotionGroup | null {
  if (item.type !== "promo-group-list-item") return null;
  const id = promotionGroupIdOf(asString(item.deeplink));
  const name = asString(item.title)?.trim();
  if (!id || !name) return null;

  const accessibilityLabel = asString(item.accessibilityLabel);
  const label = asString(recordOf(item.badge).text) ?? (accessibilityLabel?.startsWith(`${name} `) ? accessibilityLabel.slice(name.length + 1).trim() || null : null);
  return { id, name, example: asString(item.subtitle)?.trim() || null, label };
}
