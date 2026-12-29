import { RawRecord, asArray, asNumber, asRecord, asRecords, asString, recordOf } from "../../raw";
import { collectCmfEffects, isCmfPage, tabsOf } from "../../pages/cmf";
import { cleanMarkdown, extractHighlightColor, stripColorTags } from "../../pages/pml";
import type { RscPageContent } from "../../pages/types";
import { readRscGroup } from "../catalog/promotion-group";
import { isProductTile } from "../catalog/tiles";
import { readRscRecipeTile } from "../recipe/lists";
import type { CmfBlock, CmfCard, CmfItem, CmfLink, CmfLoyaltyTracker, CmfMoreTile, CmfPage, CmfPersonalPromotions, CmfSection, CmfSectionTitle, CmfTab, CmfTabs } from "./types";

/** An effect's kind: its template name (`PAGE_LAYOUT`, `CAROUSEL`) or, for items, its type (`section-title`). */
const kindOf = (effect: RawRecord): string | null => asString(effect.effect_template_name) ?? asString(effect.type);

/** A page layout (`PAGE_LAYOUT`) of a CMF page outside other layouts, e.g. a category of the promotions page. */
export type CmfLayout = { id: string };

/** A section of a CMF page and the outermost layout it is in, or `null` when it is in none. */
export type CmfLaidOutSection = { layout: CmfLayout | null; section: CmfSection };

/** Reads a CMF page into its tabs and sections (see {@link readCmfSections}), or returns `null` when the content isn't a CMF page. */
export function extractCmfPage(content: RscPageContent): CmfPage | null {
  if (!isCmfPage(content)) return null;
  return { pageId: content.pageId, tokens: content.tokens, tabs: readTabs(content), tabStyle: readTabStyle(content), sections: readCmfSections(content).map(({ section }) => section) };
}

function readTabs(content: RscPageContent): CmfTab[] {
  return collectCmfEffects(content)
    .flatMap(({ component }) => tabsOf(component))
    .map((tab) => ({ id: asString(tab.id) ?? "", title: asString(tab.title) ?? "", iconKey: asString(recordOf(tab.icon).iconKey) }));
}

/** The app falls back to pills for a tab container without a known style. */
function readTabStyle(content: RscPageContent): CmfPage["tabStyle"] {
  return collectCmfEffects(content).some(({ component }) => tabsOf(component).length > 0 && component.style === "segmented") ? "segmented" : "pill";
}

/**
 * Reads the effects of a CMF page (see `pages/cmf.ts`) into sections, in page order, each with the
 * outermost layout it is in, so a reader can keep a layout's sections together:
 * - a `PAGE_LAYOUT` holds a section's effects: its `section-title` item starts the section;
 * - a `section-title` outside a layout starts a section that the effects after it join;
 * - a `LOYALTY_POINTS_TRACKER` is a section of its own, titled by its header;
 * - `CAROUSEL`, `SWIPEABLE_STACK_CONTAINER` (cards to swipe through), `PAGINATED_CONTAINER` (pages of
 *   tiles to swipe through), `LIST`, `TAB_CONTAINER` (one of the former per filter pill), `TEXT_BLOCK`, `DIVIDER` and `PROMOBOX` are blocks.
 * A section has the effects of one tab.
 * Other effects, such as the action bar and scroll markers, and items of unknown types are left out,
 * and so are sections without blocks.
 */
export function readCmfSections(content: RscPageContent): CmfLaidOutSection[] {
  const sections: CmfLaidOutSection[] = [];
  const byTab = new Map<string | null, RawRecord[]>();
  for (const { component, tabId } of collectCmfEffects(content)) byTab.set(tabId, [...(byTab.get(tabId) ?? []), component]);
  for (const [tabId, effects] of byTab) readEffects(effects, sections, null, tabId);
  return sections.filter(({ section }) => section.blocks.length > 0);
}

function readEffects(effects: RawRecord[], sections: CmfLaidOutSection[], layout: CmfLayout | null, tabId: string | null): void {
  let current: CmfSection | null = null;
  for (const effect of effects) {
    const kind = kindOf(effect);
    if (kind === "section-title") {
      current = { id: asString(effect.id) ?? "", tabId, title: readTitle(effect), blocks: [] };
      sections.push({ layout, section: current });
    } else if (kind === "PAGE_LAYOUT") {
      readEffects(asRecords(effect.items), sections, layout ?? { id: asString(effect.id) ?? "" }, tabId);
      current = null;
    } else if (kind === "LOYALTY_POINTS_TRACKER") {
      const header = recordOf(effect.header);
      sections.push({ layout, section: { id: asString(header.id) ?? "", tabId, title: readTitle(header), blocks: [readLoyaltyTracker(effect)] } });
      current = null;
    } else {
      const block = readBlock(effect);
      if (!block) continue;
      if (!current) {
        current = { id: "id" in block ? block.id : "", tabId, title: null, blocks: [] };
        sections.push({ layout, section: current });
      }
      current.blocks.push(block);
    }
  }
}

function readTitle(item: RawRecord): CmfSectionTitle | null {
  const text = asString(item.title);
  if (!text) return null;
  const slots = recordOf(item.slots);
  const slotPart = (slot: string, type: string): RawRecord | undefined => asRecords(slots[slot]).find((part) => part.type === type);
  const label = slotPart("leading", "LABEL");
  const labelText = asString(label?.text);
  return {
    text,
    deeplink: asString(recordOf(item.navigation).deeplink) ?? deeplinkOf(item, "titlePress"),
    label: labelText ? { text: labelText, colorScheme: asString(label?.colorScheme) } : null,
    laurel: asString(slotPart("trailing", "LAUREL_LEAF")?.text),
    large: item.variant === "LARGE",
  };
}

function readBlock(effect: RawRecord): CmfBlock | null {
  const id = asString(effect.id) ?? "";
  const kind = kindOf(effect);
  switch (kind) {
    case "CAROUSEL":
    case "SWIPEABLE_STACK_CONTAINER":
    case "PAGINATED_CONTAINER":
    case "LIST": {
      const items = readItems(effect.items);
      if (items.length === 0) return null;
      return { type: kind === "LIST" ? "list" : "carousel", id, density: asString(effect.density), items };
    }
    case "TEXT_BLOCK": {
      const markdown = asString(effect.markdown) ?? "";
      const text = cleanMarkdown(markdown);
      return text ? { type: "text", id, text, fontSize: asNumber(effect.font_size), bold: isAllBold(markdown) } : null;
    }
    case "DIVIDER":
      return { type: "divider" };
    case "TAB_CONTAINER":
      return readTabsBlock(effect, id);
    case "PROMOBOX":
      return readPersonalPromotions(effect, id);
    default:
      return null;
  }
}

/** Reads a row with filter pills. Each item is the block of one pill, with the pill's text as `tab_name`. */
function readTabsBlock(effect: RawRecord, id: string): CmfTabs | null {
  const tabs = asRecords(effect.items).flatMap((tab) => {
    const block = readBlock(tab);
    return block ? [{ id: asString(tab.id) ?? "", title: asString(tab.tab_name) ?? "", block }] : [];
  });
  return tabs.length > 0 ? { type: "tabs", id, tabs } : null;
}

function readItems(value: unknown): CmfItem[] {
  return asArray(value).flatMap((item): CmfItem[] => {
    if (isProductTile(item)) return [{ type: "product", product: item }];
    const record = asRecord(item);
    if (!record) return [];
    switch (record.type) {
      case "selling-group": {
        const recipe = readRscRecipeTile(record);
        return recipe ? [{ type: "recipe", recipe }] : [];
      }
      case "campaign": {
        const card = readCard(record);
        return card ? [{ type: "card", card }] : [];
      }
      case "list-item": {
        const link = readLink(record);
        return link ? [{ type: "link", link }] : [];
      }
      case "promo-group-list-item": {
        const group = readRscGroup(record);
        return group ? [{ type: "promotionGroup", group }] : [];
      }
      case "more":
        return [{ type: "more", more: readMoreTile(record) }];
      default:
        return [];
    }
  });
}

/** Reads a campaign card. Its texts carry the color as tags (`#(WHITE)text#(WHITE)`). */
function readCard(item: RawRecord): CmfCard | null {
  const imageId = asString(item.imageId);
  if (!imageId) return null;
  const title = asString(item.title);
  const subtitle = asString(item.subtitle);
  return {
    id: asString(item.id) ?? imageId,
    imageId,
    title: stripColorTags(title ?? "") || null,
    subtitle: stripColorTags(subtitle ?? "") || null,
    textColor: extractHighlightColor(title ?? subtitle ?? ""),
    textPosition: item.copyPlacement === "BOTTOM" ? "bottom" : "top",
    aspectRatio: readAspectRatio(asString(item.aspectRatio)),
    deeplink: asString(item.deeplink) ?? deeplinkOf(item, "cardPress"),
  };
}

/** Whether markdown is bold as a whole, e.g. `**Melkboer**`. */
function isAllBold(markdown: string): boolean {
  return /^\*\*[^*]+\*\*$/.test(stripColorTags(markdown).trim());
}

/** Reads a ratio such as `"794:1000"` as width divided by height. */
function readAspectRatio(ratio: string | null): number | null {
  const [width, height] = (ratio ?? "").split(":").map(Number);
  return width > 0 && height > 0 ? width / height : null;
}

function readLink(item: RawRecord): CmfLink | null {
  const title = asString(item.title) ?? "";
  const laurel = asString(recordOf(item.laurelLeaf).text);
  if (!title && !laurel) return null;
  const label = recordOf(item.label);
  const labelText = asString(label.title);
  return {
    id: asString(item.id) ?? (title || laurel || ""),
    title,
    imageId: asString(item.image),
    deeplink: asString(item.deeplink) ?? deeplinkOf(item, "rowPress"),
    label: labelText ? { text: labelText, backgroundColor: asString(label.backgroundColor), textColor: asString(label.textColor) } : null,
    laurel,
    isCard: item.presentation === "CARD",
  };
}

function readMoreTile(item: RawRecord): CmfMoreTile {
  return {
    id: asString(item.id) ?? "",
    text: asString(item.text),
    deeplink: deeplinkOf(item, "tilePress"),
    imageIds: asRecords(item.previewItems).flatMap((preview) => asString(preview.imageId) ?? []),
    totalCount: asNumber(item.totalItemsCount),
  };
}

/** Reads the personal promotions box. The number left to pick is in the activation snapshot. */
function readPersonalPromotions(effect: RawRecord, id: string): CmfPersonalPromotions | null {
  const items = readItems(effect.items);
  if (items.length === 0) return null;
  return {
    type: "personalPromotions",
    id,
    title: asString(effect.title) ?? "",
    deeplink: asString(effect.deeplink),
    remaining: asNumber(recordOf(effect.activationSnapshot).remainingActivations),
    max: asNumber(recordOf(effect.counter).maxActivations),
    items,
  };
}

function readLoyaltyTracker(effect: RawRecord): CmfLoyaltyTracker {
  const viewModel = recordOf(effect.viewModel);
  const headline = recordOf(viewModel.headline);
  const pointsLabel = recordOf(viewModel.pointsLabel);
  const footer = recordOf(viewModel.footer);
  const footerMessage = asString(footer.message);
  return {
    type: "loyaltyTracker",
    backgroundImageId: asString(viewModel.backgroundImageId),
    headline: { prefix: asString(headline.prefix) ?? "", highlight: asString(headline.highlight) ?? "" },
    points: asNumber(viewModel.points),
    pointsLabel: { prefix: asString(pointsLabel.prefix) ?? "", suffix: asString(pointsLabel.suffix) ?? "" },
    footer: footerMessage ? { message: footerMessage, iconImageId: asString(footer.iconImageId) } : null,
  };
}

/** The deep link of an item's `open-deeplink` action in an interaction slot, e.g. `cardPress`. */
function deeplinkOf(item: RawRecord, slot: string): string | null {
  const actions = asRecords(recordOf(recordOf(recordOf(item.interaction).slots)[slot]).actions);
  const action = actions.find((candidate) => candidate.type === "open-deeplink");
  return asString(recordOf(action?.payload).deeplink);
}
