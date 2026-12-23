import type { CountryCode } from "../../types/common";
import type { FusionPage } from "../../pages/fusion";
import type { RscPageContent } from "../../pages/types";
import { findRscNode } from "../../pages/rsc";
import { AnalyticsContext, analyticsContexts, cleanMarkdown, collectMarkdowns, findNode, findNodeById, PmlNode, walkNodes } from "../../pages/pml";
import { asNumber, asRecord, asRecords, asString, recordOf } from "../../raw";
import { readRscPriceRanges } from "../catalog/search";
import { readRowProduct } from "./rsc-recipe";
import type { RecipeIngredientEditor, RecipeIngredientOption, RecipeIngredientOptionGroup } from "./types";

/** The app's texts on the page, per country. */
const COPY: Record<CountryCode, { popular: string; alternatives: string; originalRecipe: string }> = {
  NL: { popular: "Klanten kiezen ook", alternatives: "Alternatieven", originalRecipe: "volgens origineel recept" },
  DE: { popular: "Andere wählten auch", alternatives: "Alternativen", originalRecipe: "nach dem Originalrezept" },
  FR: { popular: "Les plus populaires", alternatives: "Alternative", originalRecipe: "selon la recette initiale" },
};

const readQuantities = (value: unknown): Record<string, number> => Object.fromEntries(Object.entries(recordOf(value)).filter((entry): entry is [string, number] => typeof entry[1] === "number"));

/**
 * Reads the ingredient editor (`selling-group-component-edit-page`) served as RSC: one `editor`
 * component whose `viewModel` prop holds the sections with products. `candidateIds` are the
 * ingredient's own products, `popularIds` the suggestions.
 */
export function extractRscIngredientEditor(ingredientId: string, content: RscPageContent, countryCode: CountryCode): RecipeIngredientEditor {
  const viewModel = asRecord(findRscNode(content.nodes, "editor")?.props.viewModel);
  if (!viewModel) throw new Error(`Picnic has no editor for ingredient ${ingredientId}: it isn't in the recipe or can't be edited`);
  const copy = COPY[countryCode] ?? COPY.NL;
  const isUserRecipe = recordOf(viewModel.editParams).isUdr === true;
  const popularIds = new Set(Array.isArray(viewModel.popularIds) ? viewModel.popularIds : []);

  const groups = asRecords(viewModel.sections).flatMap((section): RecipeIngredientOptionGroup[] => {
    const options = asRecords(section.rows).map((row): RecipeIngredientOption => {
      const isAvailable = row.available !== false;
      const { name, ...product } = readRowProduct(row, isAvailable);
      const [unitQuantity, ...tags] = asRecords(row.suffixes).flatMap((suffix) => asString(suffix.text) ?? []);
      const priceRanges = readRscPriceRanges(recordOf(row.price).priceRanges);
      return { sellingUnitId: String(row.id), name: name ?? "", ...product, priceRanges: priceRanges.length > 1 ? priceRanges : null, unitQuantity: unitQuantity ?? null, tags, isAvailable };
    });
    if (options.length === 0) return [];
    return [
      {
        type: options.some((option) => popularIds.has(option.sellingUnitId)) ? "SUGGESTED" : "OWN",
        title: asString(section.title) ?? (isUserRecipe ? copy.alternatives : copy.popular),
        options,
      },
    ];
  });

  const amount = asString(viewModel.requiredAmount);
  return { ingredientId, neededText: amount ? `${amount} ${copy.originalRecipe}` : null, groups, selected: readQuantities(viewModel.originalQuantities) };
}

// ─── Fusion page ──────────────────────────────────────────────────────────────

const GROUP_ID = /^editable-selling-unit-list-(?!subheader-)(.*)$/;
const TILE_ID = /^core_selling_unit_(s\d+)_stepper_state$/;
const PRICE = /^\d+[.,]\d{2}$/;
/** A package size, e.g. "500 g", "400 gram", "6 stuks", "2 pièces". */
const PACKAGE_SIZE = /^\d+(?:[.,]\d+)?\s*(?:x\s*\d+(?:[.,]\d+)?\s*)?(?:g|gram|kg|kilo|ml|milliliter|cl|l|liter|litre|st|stk|stuks?|st[üu]ck|pi[eè]ces?|pcs?|pack|pak)\.?$/i;
/** Every tile repeats the page's background image before the product image. */
const BACKGROUND_IMAGE = "picnic-page/";
/** A name has two letters in a row; "300g" and numbers don't count as one. */
const WORD = /\p{L}{2}/u;

const centsOf = (text: string): number => Math.round(parseFloat(text.replace(",", ".")) * 100);

const textLines = (node: unknown): string[] =>
  collectMarkdowns(node)
    .map((markdown) => cleanMarkdown(markdown))
    .filter(Boolean);

/** The nodes whose id matches, each once and in page order. */
function nodesWithId(root: unknown, pattern: RegExp): { node: PmlNode; match: string }[] {
  const found = new Map<string, { node: PmlNode; match: string }>();
  walkNodes(root, (node) => {
    const match = typeof node.id === "string" ? pattern.exec(node.id) : null;
    if (match && !found.has(match[0])) found.set(match[0], { node, match: match[1] });
  });
  return [...found.values()];
}

/** The promotion in a tile's analytics, which has exact amounts in cents. */
function findPromotion(tile: PmlNode): AnalyticsContext["data"] {
  let promotion: AnalyticsContext["data"];
  walkNodes(tile, (node) => {
    promotion ??= analyticsContexts(node).find((context) => context.schema?.includes("/promotion/"))?.data;
  });
  return promotion;
}

/** Reads a tile by the order of its texts: the name, the brand (after a ">"), the prices, the package size and labels. */
function readTile(tile: PmlNode, sellingUnitId: string): RecipeIngredientOption {
  const lines = textLines(tile);
  const promotion = findPromotion(tile);
  const promotionLabel = asString(promotion?.promotion_label);
  const chevron = lines.indexOf(">");
  const brand = chevron >= 0 ? (lines[chevron + 1] ?? null) : null;

  const prices = lines.filter((line) => PRICE.test(line)).map(centsOf);
  const price = asNumber(promotion?.price) ?? prices[0] ?? null;
  const reference = asNumber(promotion?.strikethrough_price) ?? prices[1] ?? null;

  // Unit words differ per country, so fall back to the position: the size follows the prices.
  const lastPrice = lines.reduce((last, line, index) => (PRICE.test(line) ? index : last), -1);
  const sizeByWord = lines.findIndex((line) => PACKAGE_SIZE.test(line));
  const size = sizeByWord >= 0 ? sizeByWord : lastPrice >= 0 && lastPrice + 1 < lines.length ? lastPrice + 1 : -1;

  const name = lines.find((line) => line !== brand && line !== promotionLabel && !PRICE.test(line) && !PACKAGE_SIZE.test(line) && WORD.test(line)) ?? "";
  const labels = size >= 0 ? lines.slice(size + 1).filter((line) => WORD.test(line) && line !== name) : [];
  const image = findNode(tile, (node) => {
    const id = asString(recordOf(node.source ?? node.fallbackSource).id);
    return node.type === "IMAGE" && id !== null && !id.startsWith(BACKGROUND_IMAGE);
  });
  // A tile without a price shows why the product can't be ordered.
  const isAvailable = price !== null;

  return {
    sellingUnitId,
    name,
    brand,
    imageId: asString(recordOf(image?.source ?? image?.fallbackSource).id),
    price,
    originalPrice: price !== null && reference !== null && reference > price ? reference : null,
    priceRanges: null,
    promotionLabel,
    unitQuantity: lines[size] ?? null,
    tags: isAvailable ? labels : [],
    isAvailable,
    unavailableReason: isAvailable ? null : (labels[0] ?? null),
  };
}

/**
 * Reads the ingredient editor served as Fusion. A group is a block whose id ends with its title; the
 * first one holds the ingredient's own products. Availability is read from the tiles: the page's
 * `unavailableSellingUnitIds` is empty even when a tile says the product isn't available.
 */
export function extractFusionIngredientEditor(ingredientId: string, page: FusionPage): RecipeIngredientEditor {
  const groups = nodesWithId(page, GROUP_ID)
    .map(({ node, match: title }, index): RecipeIngredientOptionGroup => ({
      type: index === 0 ? "OWN" : "SUGGESTED",
      title,
      options: nodesWithId(node, TILE_ID).map((tile) => readTile(tile.node, tile.match)),
    }))
    .filter((group) => group.options.length > 0);
  const state = recordOf(findNodeById(page, "SellingGroupComponentEditingRootState")?.state);
  return {
    ingredientId,
    // The first line of the header is the page's title.
    neededText: textLines(findNodeById(page, "ingredient-editing-header"))[1] ?? null,
    groups,
    selected: readQuantities(state.originallySelectedSellingUnits),
  };
}
