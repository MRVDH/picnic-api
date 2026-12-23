import { cleanMarkdown, collectMarkdowns, findNodeById, findNodeByIdPrefix, walkNodes } from "../../pages/pml";
import type { RscPageContent } from "../../pages/types";
import { readCmfSections } from "../app/cmf-page";
import { collectFusionProductTiles } from "./tiles";
import type { Favorites, FavoritesAisle, ProductTile } from "./types";

/** The tabs at the top of the favorites page, one per aisle: `aisles-segment-control-<AISLE>`. */
const AISLE_TAB_ID_PREFIX = "aisles-segment-control-";
/** The block with an aisle's header and products: `aisle-<AISLE>`. Aisles the page loads later have none. */
const AISLE_ID_PREFIX = "aisle-";
/** The button below a long aisle that opens the full list (`aisle-deep-dive`). */
const MORE_BUTTON_ID_PREFIX = "core-vertical-tiles-more-button-pml";

/** The layout of an aisle on the RSC page: `<aisle>-aisle`, e.g. `dairy-aisle`, in some A/B tests with a suffix (`dairy-aisle-test20261221-nodiversity`). */
const RSC_AISLE_LAYOUT = /^(.+?)-aisle(?:-.+)?$/;
/** The block with the products the customer buys in an aisle; other tabs of the aisle, such as "Acties", load later. */
const RSC_FAVORITES_BLOCK_ID = "for-you-carousel";

/**
 * Reads the favorites page (`purchases-page-root`) served as Fusion: the aisles from its tabs, and the
 * products the page shows per aisle. The page shows part of a long aisle with a button to the
 * full list, and loads the last aisles and the promotions within an aisle later (`SUSPENSE`
 * components); those are left out.
 */
export function extractFavorites(page: unknown): Favorites {
  const aisles: FavoritesAisle[] = [];
  walkNodes(page, (node) => {
    if (typeof node.id !== "string" || !node.id.startsWith(AISLE_TAB_ID_PREFIX)) return;
    const id = node.id.slice(AISLE_TAB_ID_PREFIX.length);
    if (aisles.some((aisle) => aisle.id === id)) return;

    const block = findNodeById(page, `${AISLE_ID_PREFIX}${id}`);
    aisles.push({
      id,
      title: cleanMarkdown(collectMarkdowns(node)[0] ?? "") || id,
      products: block ? collectFusionProductTiles(block, (n) => n.type === "SUSPENSE") : [],
      complete: block !== null && findNodeByIdPrefix(block, MORE_BUTTON_ID_PREFIX) === null,
    });
  });
  return { aisles };
}

/**
 * Reads the favorites page (`purchases-page-root`) served as RSC. It is a CMF page with one layout
 * per aisle. A long aisle ends with a tile that opens the full list. The aisle ids are in lower case
 * on this page; they are returned in upper case, as the Fusion page and `aisle-deep-dive` have them.
 */
export function extractRscFavorites(content: RscPageContent): Favorites {
  const aisles = readCmfSections(content).flatMap(({ layout, section }): FavoritesAisle[] => {
    const id = layout?.id.match(RSC_AISLE_LAYOUT)?.[1].toUpperCase();
    if (!id) return [];
    const blocks = section.blocks.flatMap((block) => (block.type === "tabs" ? block.tabs.map((tab) => tab.block) : [block]));
    const items = blocks.flatMap((block) => ("items" in block && block.id === RSC_FAVORITES_BLOCK_ID ? block.items : []));
    return [
      {
        id,
        title: section.title?.text ?? id,
        products: items.flatMap((item) => (item.type === "product" ? [item.product] : [])),
        complete: items.length > 0 && !items.some((item) => item.type === "more"),
      },
    ];
  });
  return { aisles };
}

/** Reads the full list of an aisle (`aisle-deep-dive`, Fusion): its product tiles. */
export function extractFavoritesInAisle(page: unknown): ProductTile[] {
  return collectFusionProductTiles(page);
}
