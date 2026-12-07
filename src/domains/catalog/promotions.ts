import type { RscPageContent } from "../../pages/types";
import { findRscNode } from "../../pages/rsc";
import { PmlNode, analyticsContexts, childrenOf, cleanMarkdown, collectMarkdowns, findNode, findNodeByIdPrefix, walkNodes } from "../../pages/pml";
import { CmfLayout, readCmfSections } from "../app/cmf-page";
import type { CmfCard, CmfItem } from "../app/types";
import { promotionGroupIdOf } from "./promotion-group";
import { collectFusionProductTiles, isProductTile } from "./tiles";
import type { ProductTile, PromotionGroup, PromotionGroupProducts, PromotionSection, Promotions } from "./types";

/** The block of the promotions page whose children are the sections, between marker components. */
const LAYOUT_CONTENT_ID_PREFIX = "campaign-page-layout-content";

// ─── Promotions page (RSC) ────────────────────────────────────────────────────

/** A section of the promotions page before its items are read. */
type RscSection = { id: string; title: string; items: CmfItem[] };

/**
 * Reads the promotions page (`promo-page-root`) served as RSC, a CMF page read by `readCmfSections`
 * (`app/cmf-page.ts`). A section is a page layout outside other layouts, e.g. "Zuivel", with the
 * sections in it: its title is the first section title in it, and it has the products and promotion
 * groups of their lists and carousels. The personal promotions ("Keuzekorting") are a section of
 * their own. Sections without products or groups are left out.
 */
export function extractRscPromotions(content: RscPageContent): Promotions {
  const sections: RscSection[] = [];
  const layouts = new Map<CmfLayout, RscSection>();
  for (const { layout, section } of readCmfSections(content)) {
    let target = layout ? layouts.get(layout) : undefined;
    if (layout && !target) {
      target = { id: layout.id, title: "", items: [] };
      layouts.set(layout, target);
      sections.push(target);
    }
    if (target && !target.title) target.title = section.title?.text ?? "";
    for (const block of section.blocks) {
      if (block.type === "personalPromotions") sections.push({ id: block.id, title: block.title, items: block.items });
      else if (target && (block.type === "carousel" || block.type === "list")) target.items.push(...block.items);
    }
  }
  return { sections: sections.map(readRscSection).filter((section) => section.products.length > 0 || section.groups.length > 0) };
}

function readRscSection({ id, title, items }: RscSection): PromotionSection {
  const products = new Map<string, ProductTile>();
  const groups = new Map<string, PromotionGroup>();
  for (const item of items) {
    if (item.type === "product" && !products.has(item.product.id)) products.set(item.product.id, item.product);
    const group = item.type === "promotionGroup" ? item.group : item.type === "card" ? readCardGroup(item.card) : null;
    // A list item has the promotion; a campaign card for the same group has none.
    const known = group ? groups.get(group.id) : undefined;
    if (group && (!known || (group.label && !known.label))) groups.set(group.id, group);
  }
  return { id, title, products: [...products.values()], groups: [...groups.values()] };
}

/** Reads a campaign card that opens a promotion group page as that group, e.g. "Fruit van de week". */
function readCardGroup(card: CmfCard): PromotionGroup | null {
  const id = promotionGroupIdOf(card.deeplink);
  return id && card.title ? { id, name: card.title, example: card.subtitle, label: null } : null;
}

// ─── Promotions page (Fusion) ─────────────────────────────────────────────────

/**
 * Reads the promotions page (`promo-page-root`, Fusion). Its layout block holds a component per
 * section with marker components around it; a section has a header, product tiles and cards for
 * promotions on several products. Sections without products or cards are left out.
 */
export function extractPromotions(page: unknown): Promotions {
  const layout = findNodeByIdPrefix(page, LAYOUT_CONTENT_ID_PREFIX);
  const sections = (layout ? childrenOf(layout) : [])
    // The markers around a section are PML components without content.
    .filter((child) => child.type !== "PML")
    .map(readSection)
    .filter((section) => section.products.length > 0 || section.groups.length > 0);
  return { sections };
}

function readSection(section: PmlNode): PromotionSection {
  const header = findNode(section, (n) => n.type === "RICH_TEXT" && typeof n.textType === "string" && n.textType.startsWith("HEADER") && typeof n.markdown === "string");
  return {
    id: typeof section.id === "string" ? section.id : "",
    title: header ? cleanMarkdown(header.markdown as string) : "",
    products: collectFusionProductTiles(section),
    groups: collectGroups(section),
  };
}

/**
 * Reads the promotion group cards: components whose analytics link to a `promo-group-deep-dive`
 * page. A card has the name, a line with an example product and a badge with the promotion. A
 * banner can link to the same group; the card is the component whose id ends with the group id.
 */
function collectGroups(section: PmlNode): PromotionGroup[] {
  const groups = new Map<string, { group: PromotionGroup; isCard: boolean }>();
  walkNodes(section, (node) => {
    const deeplink = analyticsContexts(node)
      .map((context) => context.data?.deeplink)
      .find((link): link is string => typeof link === "string" && link.includes("id=promo-group-deep-dive"));
    const id = promotionGroupIdOf(deeplink ?? null);
    if (!id) return;
    const isCard = typeof node.id === "string" && node.id.endsWith(id);
    if (groups.get(id)?.isCard || (groups.has(id) && !isCard)) return;

    const label = badgeText(node);
    const [name, example] = collectMarkdowns(node)
      .map(cleanMarkdown)
      .filter((text) => text !== "" && text !== label);
    if (name) groups.set(id, { group: { id, name, example: example ?? null, label }, isCard });
  });
  return [...groups.values()].map(({ group }) => group);
}

/** The text of the innermost colored container with one text: the promotion badge of a card. */
function badgeText(card: PmlNode): string | null {
  let text: string | null = null;
  walkNodes(card, (node) => {
    if (node.type !== "CONTAINER" || typeof node.backgroundColor !== "string") return;
    const texts = collectMarkdowns(node);
    if (texts.length === 1) text = cleanMarkdown(texts[0]) || null;
  });
  return text;
}

/**
 * Reads a promotion group page (`promo-group-deep-dive`, RSC): its `promo-deep-dive-content`
 * component has the name and the product tiles.
 */
export function extractPromotionGroup(groupId: string, content: RscPageContent): PromotionGroupProducts {
  const props = findRscNode(content.nodes, "promo-deep-dive-content")?.props ?? {};
  const tiles = Array.isArray(props.sellableTiles) ? props.sellableTiles : [];
  return {
    id: groupId,
    name: typeof props.name === "string" ? props.name : "",
    products: tiles.filter(isProductTile),
  };
}
