import type { CountryCode } from "../../types/common";
import type { RscPageContent } from "../../pages/types";
import { findRscNode } from "../../pages/rsc";
import { cleanMarkdown, stripColorTags } from "../../pages/pml";
import { asArray, asNumber, asRecord, asRecords, asString, RawRecord, recordOf } from "../../raw";
import { readNutritionRows } from "../catalog/nutrition";
import { toCents } from "../catalog/search";
import type { NutritionRow } from "../catalog/types";
import { parseMinutes } from "./lists";
import { combineAllergens } from "./recipe";
import type { Recipe, RecipeAllergens, RecipeIngredient, RecipeIngredientSwapType, RecipeTime } from "./types";

type RecipeCopy = {
  total: string;
  activeTime: string;
  hours: string;
  needed: string;
  toTaste: string;
  stepsWarning: (portions: number) => string;
  nutrients: Record<string, string>;
};

/** The app's texts for the parts of the page that come as data, per country. */
const COPY: Record<CountryCode, RecipeCopy> = {
  NL: {
    total: "Totaal",
    activeTime: "bereidingstijd",
    hours: "u",
    needed: "nodig",
    toTaste: "naar smaak",
    stepsWarning: (portions) => `Let op: dit is de originele bereidingswijze voor ${portions} ${portions === 1 ? "portie" : "porties"}`,
    nutrients: {
      ENERGY: "Energie",
      ENERGY_CALORIES: "kcal",
      FAT: "Vet",
      // The app says "waarvan suikers" here, which is a mistake in its texts.
      FAT_SATURATED: "waarvan verzadigd",
      CARBS: "Koolhydraten",
      CARBS_SUGAR: "waarvan suikers",
      PROTEIN: "Eiwit",
      SALT: "Zout",
      FIBER: "Vezels",
    },
  },
  DE: {
    total: "Gesamt",
    activeTime: "Zubereitung",
    hours: "h",
    needed: "benötigt",
    toTaste: "nach Belieben",
    stepsWarning: (portions) => `Achtung: Das ist die ursprüngliche Kochanleitung für ${portions} ${portions === 1 ? "Portion" : "Portionen"}.`,
    nutrients: {
      ENERGY: "Brennwert",
      ENERGY_CALORIES: "kcal",
      FAT: "Fett",
      FAT_SATURATED: "davon gesättigt",
      CARBS: "Kohlenhydrate",
      CARBS_SUGAR: "davon Zucker",
      PROTEIN: "Eiweiß",
      SALT: "Salz",
      FIBER: "Ballaststoffe",
    },
  },
  FR: {
    total: "Au total",
    activeTime: "de préparation",
    hours: "h",
    needed: "nécessaires",
    toTaste: "selon votre goût",
    stepsWarning: (portions) => `À noter: ces instructions sont pour ${portions} ${portions === 1 ? "portion" : "portions"}.`,
    nutrients: {
      ENERGY: "Énergie",
      ENERGY_CALORIES: "kcal",
      FAT: "Graisses",
      FAT_SATURATED: "saturées",
      CARBS: "Glucides",
      CARBS_SUGAR: "dont sucre",
      PROTEIN: "Protéines",
      SALT: "Sel",
      FIBER: "Fibres",
    },
  },
};

/** The ingredient types of the page's sections; the ingredients before the first section title are `CORE`. */
const SECTION_TYPES: Record<string, string> = { stockable: "CORE_STOCKABLE", cupboard: "CUPBOARD", variation: "VARIATION" };

/** Nutrients the app shows below another one ("waarvan suikers"). */
const SUB_NUTRIENTS = ["ENERGY_CALORIES", "FAT_SATURATED", "CARBS_SUGAR"];

const markdownText = (value: unknown): string | null => cleanMarkdown(asString(value) ?? "") || null;

/** A product row's name; the app puts a prefix such as "Bio " in front of it. */
export const readRowName = (row: RawRecord): string | null => {
  const title = recordOf(row.title);
  return `${asString(title.prefix) ?? ""}${asString(title.title) ?? ""}` || null;
};

/** What a product row (`sellable-row`) of the recipe and ingredient editor pages shows. */
export function readRowProduct(row: RawRecord, isAvailable: boolean) {
  const price = recordOf(row.price);
  const images = recordOf(row.images);
  const displayPrice = toCents(price.value);
  const referencePrice = toCents(price.referenceValue);
  const subtitle = asString(recordOf(row.subtitle).text);
  return {
    name: readRowName(row),
    // The line below the name is the brand, or the reason why the product can't be ordered.
    brand: isAvailable ? subtitle : null,
    unavailableReason: isAvailable ? null : subtitle,
    imageId: asString(recordOf(images.primaryImage).imageId) ?? asString(recordOf(images.sellingUnitImage).imageId),
    price: displayPrice,
    originalPrice: displayPrice !== null && referencePrice !== null && referencePrice > displayPrice ? referencePrice : null,
    promotionLabel: asString(recordOf(price.label).text),
  };
}

/** The first object among an interaction's actions for which `read` returns something. */
function findInActions<T>(interaction: unknown, read: (payload: RawRecord) => T | null): T | null {
  for (const slot of Object.values(recordOf(recordOf(interaction).slots))) {
    for (const action of asRecords(recordOf(slot).actions)) {
      const found = read(recordOf(action.payload));
      if (found !== null) return found;
    }
  }
  return null;
}

/** The ingredient rows, each with the type of the section it is in. */
function readIngredientItems(items: RawRecord[]): { item: RawRecord; sectionType: string }[] {
  let sectionType = "CORE";
  return items.flatMap((item) => {
    if (item.type === "section-title") sectionType = SECTION_TYPES[String(item.section)] ?? "CORE";
    return item.type === "ingredient" ? [{ item, sectionType }] : [];
  });
}

/** The ingredients the app adds to the cart, by component id: their type, swap type and products with quantities. */
function readCartComponents(footer: RawRecord): Map<string, RawRecord> {
  const components = findInActions(footer.interaction, (payload) => {
    const list = asRecords(payload.components);
    return list.length > 0 ? list : null;
  });
  return new Map((components ?? []).map((component) => [String(component.component_id), component]));
}

function readAllergens(items: RawRecord[]): Map<string, RecipeAllergens> {
  const content = recordOf(items.find((item) => item.kind === "allergens")?.content);
  return new Map(
    asRecords(content.components).map((component) => [
      String(component.componentId),
      {
        contains: asRecords(component.contains).flatMap((allergen) => asString(allergen.name) ?? []),
        mayContain: asArray(component.mayContain).flatMap((name) => asString(name) ?? []),
      },
    ]),
  );
}

function readNutrition(items: RawRecord[], copy: RecipeCopy): NutritionRow[] {
  const content = recordOf(items.find((item) => item.kind === "nutrition")?.content);
  return readNutritionRows(
    asRecords(content.rows).map((row) => {
      const nutrient = String(row.nutrient);
      return { label: copy.nutrients[nutrient] ?? nutrient, value: asString(row.value), isCategory: !SUB_NUTRIENTS.includes(nutrient), backgroundColor: null };
    }),
  );
}

/** A duration as the app shows it ("1 u 10 min") and in minutes. */
function readDuration(value: unknown, copy: RecipeCopy): { text: string; minutes: number | null } | null {
  const duration = asRecord(value);
  if (!duration) return null;
  const text = asString(duration.value);
  if (text) return { text, minutes: parseMinutes(text) };
  const hours = asNumber(duration.hours) ?? 0;
  const minutes = asNumber(duration.minutes) ?? 0;
  const parts = [hours ? `${hours} ${copy.hours}` : "", minutes ? `${minutes} min` : ""].filter(Boolean);
  return parts.length > 0 ? { text: parts.join(" "), minutes: hours * 60 + minutes } : null;
}

/** The needed amount as the app shows it: "(150 g nodig)", or "naar smaak". */
function readNeededText(item: RawRecord, copy: RecipeCopy): string | null {
  const amount = asString(item.componentAmount);
  if (!amount) return null;
  return item.displayUnitOfMeasurement === copy.toTaste ? amount : `(${amount} ${copy.needed})`;
}

/**
 * Extracts structured details of a catalog or user-defined recipe from a `selling-group-details-page`
 * RSC page: one component whose `viewModel` prop holds the recipe. It returns the same model as
 * `extractRecipeDetails` does for a Fusion page, with these differences: the page has no image type
 * and no price tiers (`imageType` and `priceRanges` are null), and an ingredient's `status` follows
 * from its availability.
 * @param {string} recipeId The recipe id that was requested.
 * @param {RscPageContent} content The content of the recipe page.
 * @param {CountryCode} countryCode The country, for the texts the app adds.
 * @throws {Error} When the page has no recipe, e.g. because the recipe isn't offered for the requested portions.
 */
export function extractRscRecipeDetails(recipeId: string, content: RscPageContent, countryCode: CountryCode): Recipe {
  const viewModel = asRecord(findRscNode(content.nodes, "index")?.props.viewModel);
  if (!viewModel) throw new Error(`Picnic has no details for recipe ${recipeId}: it doesn't exist or isn't offered for this number of portions`);
  const copy = COPY[countryCode] ?? COPY.NL;
  const header = recordOf(viewModel.header);
  const title = recordOf(viewModel.title);
  const sections = recordOf(viewModel.content);
  const instructions = recordOf(sections.instructions);
  const items = asRecords(recordOf(sections.ingredients).items);

  const cartComponents = readCartComponents(recordOf(viewModel.footer));
  const allergens = readAllergens(items);
  const checkedIds = new Set(asArray(recordOf(viewModel.selection).initialIncludedComponentIds));

  const ingredients = readIngredientItems(items).flatMap(({ item, sectionType }): RecipeIngredient[] => {
    const ingredientId = String(item.componentId);
    const row = recordOf(item.row);
    const isAvailable = item.available !== false;
    const component = cartComponents.get(ingredientId);
    const { name, imageId, ...product } = readRowProduct(row, isAvailable);
    const rowUnitId = asString(recordOf(recordOf(row.interaction).context).sellableId) ?? "";
    const type = asString(component?.component_type) ?? findInActions(row.interaction, (payload) => asString(recordOf(recordOf(payload.context).SELLING_GROUP).selling_group_component_type));
    // An ingredient can hold more products; the row shows one of them.
    const selected = Object.entries(recordOf(component?.selected_sellables));
    const units = selected.length > 0 ? selected : [[rowUnitId, asNumber(recordOf(row.stepper).count) ?? 1] as const];
    return units.map(([sellingUnitId, quantity]) => {
      const isShown = sellingUnitId === rowUnitId;
      return {
        ingredientId,
        name,
        sellingUnitId,
        quantity: Number(quantity),
        status: isAvailable ? "ACTIVE" : "UNAVAILABLE",
        swapType: asString(component?.component_swap_type) as RecipeIngredientSwapType | null,
        checked: checkedIds.has(ingredientId),
        type: type ?? sectionType,
        isAvailable,
        ...product,
        price: isShown ? product.price : null,
        originalPrice: isShown ? product.originalPrice : null,
        imageId: isShown ? imageId : null,
        unitQuantity: isShown ? asString(item.packageAmount) : null,
        neededText: readNeededText(item, copy),
        priceRanges: null,
        allergens: allergens.get(ingredientId) ?? { contains: [], mayContain: [] },
      };
    });
  });

  const timeAndPrice = recordOf(sections.timeAndPrice);
  const total = readDuration(timeAndPrice.duration, copy);
  const active = readDuration(timeAndPrice.activeDuration, copy);
  const times: RecipeTime[] = [
    { label: copy.total, time: total },
    { label: copy.activeTime, time: active },
  ].flatMap(({ label, time }) => (time ? [{ label, value: time.text }] : []));

  const steps = asRecords(instructions.steps).flatMap((step) => stripColorTags(asString(step.body) ?? "") || []);
  // Only set when the steps are written for another number of portions than the recipe is shown for.
  const originalPortions = steps.length > 0 ? asNumber(instructions.warningPortions) : null;
  const portions = asNumber(header.portions) ?? 0;

  return {
    id: recipeId,
    name: asString(header.name) ?? asString(title.name) ?? "",
    portions,
    defaultPortions: asNumber(header.defaultPortions) ?? portions,
    displayedPortions: portions,
    creatorType: asString(header.creatorType) ?? "UNKNOWN",
    isRecipeOwner: title.isRecipeOwner === true,
    isSaved: header.initialFavorite === true,
    imageType: null,
    imageId: title.imageHidden === true ? null : asString(recordOf(viewModel.image).imageId),
    ingredients,
    note: asString(recordOf(instructions.note).text),
    tag: markdownText(title.qualityCue),
    description: markdownText(title.description),
    times,
    cookingTimeMinutes: total?.minutes ?? active?.minutes ?? null,
    steps,
    stepsPortions: steps.length > 0 ? (originalPortions ?? asNumber(instructions.stepsPortions)) : null,
    stepsWarning: originalPortions === null ? null : copy.stepsWarning(originalPortions),
    nutritionRows: readNutrition(items, copy),
    allergens: combineAllergens([...allergens].filter(([id]) => checkedIds.has(id)).map(([, value]) => value)),
  };
}
