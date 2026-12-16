import { PriceRange } from "../../pages/fusion";
import type { RscPageContent } from "../../pages/types";
import type { CmfPage } from "../app/types";

// ─── Search ───────────────────────────────────────────────────────────────────

/** A suggestion for a search term, as the app shows it while the user types. */
export type SearchSuggestion = {
  type: "SEARCH_SUGGESTION";
  /** The suggestion's text, unique in the list. */
  id: string;
  suggestion: string;
  /** `"HISTORY"` for a term the user searched for before, `"DEFAULT"` for Picnic's own suggestions. */
  origin: "HISTORY" | "DEFAULT";
};

/** @deprecated use {@link SearchSuggestion} */
export type RawSearchSuggestion = SearchSuggestion;

/** Options for {@link CatalogService.getSearchResults}. */
export type SearchOptions = {
  /** A sorting option `name` from {@link SearchProductResults.sortingOptions}. Default: `"RELEVANCE"`. */
  sorting?: string;
  /**
   * Where the search is opened from. `"MEALS"` is the cookbook's recipe search; it sends the page
   * parameters the app's cookbook search link uses (`page_context=MEALS&is_recipe=true`).
   * Default: the product search.
   */
  context?: "MEALS";
};

/** The results of a search, as the app's search page shows them: products and recipes. */
export type SearchResults = {
  /** The search term as entered. */
  query: string;
  /** The term Picnic searched for instead (spelling correction), or `null`. */
  correctedQuery: string | null;
  /** Product results. `null` when the response has no product results. */
  products: SearchProductResults | null;
  /** Recipe results. */
  recipes: SearchRecipe[];
};

/** Product results of a search. */
export type SearchProductResults = {
  /**
   * The result sections in display order, e.g. "Opnieuw bestellen" (products bought before)
   * followed by one section per product group ("Halfvol", "Houdbaar"). A product can appear in
   * more than one section.
   */
  sections: SearchSection[];
  /** Filters shown as image tiles, e.g. "Halfvol". */
  visualFilters: SearchFilter[];
  /** Filters shown as toggles with an icon, e.g. "Bio". */
  powerFilters: SearchFilter[];
  /** Filters shown as text chips, e.g. "Acties". */
  textualFilters: SearchFilter[];
  /** Product ids per filter `facetId`, to apply a filter to the results. */
  productIdsByFacetId: Record<string, string[]>;
  /** The available sort orders. */
  sortingOptions: SearchSortingOption[];
  /** The `name` of the sort order the results are in. */
  selectedSorting: string;
};

/** A section of product results. */
export type SearchSection = {
  /** The section id, e.g. "Opnieuw bestellen". */
  id: string;
  /** The section type, e.g. "RFY" (bought before) or "VISUAL" (a product group). */
  type: string;
  /** The header shown above the section, or `null` when the app shows none. */
  title: string | null;
  /** The products in the section, in display order. */
  products: ProductTile[];
};

// ─── Comparison prices ────────────────────────────────────────────────────────

/** The base unit of a comparison price: per kilogram, per litre or per piece. */
export type ComparisonUnit = "kg" | "l" | "piece";

/** A package size as an amount of a base unit: "400 gram" is `{ amount: 0.4, unit: "kg" }`. */
export type PackageSize = {
  amount: number;
  unit: ComparisonUnit;
};

/**
 * The price per kilogram, litre or piece, computed from the price and the package size, to compare products
 * of different sizes. Picnic doesn't send one on product tiles.
 */
export type ComparisonPrice = {
  unit: ComparisonUnit;
  /** The price in cents per unit, e.g. 299 for €2.99/kg. */
  price: number;
  /** The price in cents per unit at the cheapest price tier, when buying more costs less per package, otherwise `null`. */
  lowestPrice: { price: number; fromQuantity: number } | null;
};

/** A product tile, as shown in search results and on promotion pages. */
export type ProductTile = {
  /** The selling unit id, e.g. "s1004201". */
  id: string;
  /** The product name, e.g. "Halfvolle melk". */
  name: string;
  /** Text shown before the name, or `null`. */
  namePrefix: string | null;
  /** The line below the name, usually the brand, e.g. "Campina". */
  brand: string | null;
  /** The line above the name, e.g. "Op basis van doperwten", or `null`. */
  qualityCue: string | null;
  /** The main product image id. */
  imageId: string | null;
  /** The price in cents for one unit. */
  displayPrice: number;
  /** The original price in cents when the product is discounted, otherwise `null`. */
  originalPrice: number | null;
  /** The unit price text, e.g. "€1,26/l", or `null`. */
  unitPrice: string | null;
  /** The price per kilogram, litre or piece, computed from the price and `unitQuantity`, or `null` when the size has none. */
  comparisonPrice: ComparisonPrice | null;
  /** Bundle price tiers, or `null` when the price doesn't depend on the quantity. */
  priceRanges: PriceRange[] | null;
  /**
   * The text suffixes after the name, joined with ", ": the quantity, sometimes followed by a note,
   * e.g. "1.5 liter" or "9 rollen, In prijs verlaagd".
   */
  unitQuantity: string;
  /** Labels on the tile, e.g. a promotion ("1+1 gratis"). */
  labels: ProductTileLabel[];
  /** Whether the product can't be ordered at the moment. */
  isUnavailable: boolean;
  /**
   * The customer's total number of orders, not how often this product was ordered: Picnic puts the
   * same value on every tile of a page, also on products the customer never bought. `null` on Fusion
   * tiles. Products the customer bought before are in the search section with type "RFY".
   */
  numberOfOrders: number | null;
  /**
   * How many of the product were in the customer's last order of it (Picnic's `rebuyCount`). The app
   * shows it on the tile's image (a `REBUY_COUNT` label) when it is more than 1. Picnic sends 1 for
   * products the customer never ordered, so 1 doesn't mean it was ordered. Absent on Fusion tiles.
   */
  lastOrderQuantity?: number;
  /** The deposit in cents, e.g. 60 for a pack of six bottles; absent when the product has none. */
  deposit?: number;
};

/** A label on a product tile. */
export type ProductTileLabel = {
  /** Where the label sits on the tile: "topLeft", "topRight", "middleLeft" or "bottomLeft". */
  position: string;
  /** The label type, e.g. "PROMO". */
  type: string | null;
  /** The label text, e.g. "1+1 gratis". */
  text: string | null;
};

/** A recipe in search results. */
export type SearchRecipe = {
  /** The recipe (selling group) id. */
  id: string;
  /** The recipe name, e.g. "Warme chocolademelk". */
  name: string;
  /** The line below the name, e.g. "met kruidnootjes", or `null`. */
  subtitle: string | null;
  /** The image id, e.g. "recipes/a8de51fc...". */
  imageId: string | null;
  /** Tags shown on the tile, e.g. ["15 min"]. */
  tags: string[];
  /** The minutes of the first tag that is a time ("15 + 25 min" → 40), or `null`. */
  cookingTimeMinutes: number | null;
};

/** A filter for search results. */
export type SearchFilter = {
  /** The facet the filter selects, e.g. "category_level_3.22142"; a key of `productIdsByFacetId`. */
  facetId: string;
  /** The filter name, e.g. "Halfvol". */
  name: string;
  /** The image id shown with the filter, or `null`. */
  imageId: string | null;
};

/** A sort order for search results. */
export type SearchSortingOption = {
  /** The value to pass as `SearchOptions.sorting`, e.g. "RELEVANCE". */
  name: string;
  /** The title the app shows, e.g. "Relevant voor jou". */
  title: string;
};

// ─── Categories ───────────────────────────────────────────────────────────────

/**
 * What a category link opens: the subcategories of a category ({@link CatalogService.getSubcategories}),
 * the products of a subcategory ({@link CatalogService.getCategoryProducts}), the promotions of a
 * category ({@link CatalogService.getCategoryPromotions}), or another page (follow `deeplink`).
 */
export type CategoryLinkTarget = { type: "subcategories"; categoryId: string } | { type: "products"; categoryId: string } | { type: "promotions"; categoryId: string } | { type: "page" };

/** An entry of a category list, e.g. "Fruit" or "Alle acties". */
export type CategoryLink = {
  name: string;
  imageId: string | null;
  /** A label next to the name, e.g. "1200+ producten", or null. */
  label: string | null;
  /** The deep link the app opens. */
  deeplink: string;
  target: CategoryLinkTarget;
};

/** A part of the category tree, under a heading such as "Alle categorieën", or without one. */
export type CategorySection = {
  title: string | null;
  links: CategoryLink[];
};

/** The subcategories of a category (`subcategory-page`), e.g. "Fruit": its promotions and subcategories. */
export type Subcategories = {
  categoryId: string;
  title: string;
  links: CategoryLink[];
};

/** The products of a subcategory (`category-product-overview`) or the promotions of a category. */
export type CategoryProducts = {
  categoryId: string;
  title: string;
  /** The products in sections, with the filters; the same model as the search results. */
  results: SearchProductResults;
};

// ─── Product Details ──────────────────────────────────────────────────────────

/** A collapsible info section from the product details page (e.g. Ingredients, Nutritional Values). */
export type ProductInfoSection = {
  /** Section title (e.g. "Ingrediënten", "Voedingswaarde", "Extra informatie"). */
  title: string;
  /** Section body content as raw markdown text. */
  content: string;
};

/** Promotion / discount label attached to a product (e.g. "1+1 gratis"). */
export type ProductPromotion = {
  /** Unique promotion identifier. */
  id: string;
  /** Human-readable promotion label (e.g. "1+1 gratis"). */
  label: string;
};

/** A colored badge on the product details page, such as a label ("Biologisch") or an allergen. */
export type ProductBadge = {
  /** The badge text. */
  text: string;
  /** Text color, e.g. "#4B8505". */
  textColor: string;
  /** Background color, e.g. "#ffffff". */
  backgroundColor: string;
};

/** A highlight line, e.g. "**Romig** van smaak" with a stars icon. */
export type ProductHighlight = {
  /** The text; may contain markdown and color tags. */
  text: string;
  /** The app's icon name, e.g. "STARS" (RSC page) or "starsOutlined" (Fusion page), or `null`. */
  iconKey: string | null;
  /** The deeplink the highlight opens, or `null`. */
  linkTarget: string | null;
};

/** The allergens of a product, split as the app shows them. */
export type ProductAllergens = {
  /** Allergens under "Bevat" ("Enthält", "Contient"). */
  contains: ProductBadge[];
  /**
   * Allergens under "Bevat mogelijk" ("Kann enthalten", "Peut contenir"). The RSC page shows them
   * as plain text, so they come with the regular text color and a transparent background.
   */
  mayContain: ProductBadge[];
};

/** Whether less (`"lower"`) or more (`"higher"`) of a nutrient is the healthier choice. */
export type NutritionPreference = "lower" | "higher";

/** A row of a nutrition table. */
export type NutritionRow = {
  /** The nutrient or heading, e.g. "Energie", "waarvan suikers", "Per 100 g". */
  label: string;
  /** The value, e.g. "206 kJ /", or `null` for a heading row. */
  value: string | null;
  /** Whether the row is a main nutrient rather than a sub-row ("waarvan ..."). */
  isCategory: boolean;
  /** The row's background color (the app stripes rows), or `null`. */
  backgroundColor: string | null;
  /** The number in `value` ("4,8g" is 4.8, "206 kJ /" is 206), to compare products, or `null`. */
  amount: number | null;
  /**
   * Whether less (energy, fat, sugars, salt) or more (protein, fibre) of the nutrient is the healthier choice,
   * read from the label in Dutch, German, French or English; `null` for other nutrients (carbohydrates, unsaturated fat) and headings.
   */
  preference: NutritionPreference | null;
};

/** A colored tag next to the unit quantity, e.g. "Diepvries". */
export type ProductTag = {
  text: string;
  /** The text color, or `null` when it's the regular text color. */
  color: string | null;
};

/** Structured product details from the product details page, which Picnic serves as RSC or as a Fusion page. */
export type Product = {
  /** The selling unit ID (e.g. "s1001524"). */
  id: string;
  /** The product name (e.g. "Blond"). */
  name: string;
  /** The brand name (e.g. "Affligem"), or `null`. */
  brand: string | null;
  /** The unit quantity description (e.g. "6 x 300 ml"). */
  unitQuantity: string;
  /**
   * The unit price description (e.g. "€4.81/l"), or `null` when the page has none. For products
   * with `priceRanges` it is the unit price of the first tier, which the app shows while the
   * product isn't in the cart.
   */
  unitPrice: string | null;
  /** The price per kilogram, litre or piece, computed from the price and `unitQuantity`, or `null` when the size has none. */
  comparisonPrice: ComparisonPrice | null;
  /** Badges shown before the unit quantity, e.g. a size badge "XL". */
  quantityBadges: ProductBadge[];
  /** Tags shown after the unit price, e.g. "Diepvries". */
  tags: ProductTag[];
  /** The price in cents for one unit. */
  displayPrice: number;
  /** The original price in cents when the product is discounted, otherwise `null`. */
  originalPrice: number | null;
  /** The color the app shows the price in (e.g. red for a discount), or `null` for the regular color. */
  displayPriceColor: string | null;
  /** The product's own price tiers (price per unit from a quantity), or `null` without tiers. */
  priceRanges: PriceRange[] | null;
  /**
   * Maximum number of items that can be added to the cart. The RSC page doesn't send it (the cart
   * enforces the limit), so it is 99 then, as for a Fusion page without one.
   */
  maxCount: number;
  /** Image IDs for the product gallery. */
  imageIds: string[];
  /** Label badges, e.g. "Biologisch". Can include the promotion label. */
  labels: ProductBadge[];
  /** Product description text (may contain markdown). `null` if not available. */
  description: string | null;
  /** Highlight lines with their icons. */
  highlightItems: ProductHighlight[];
  /** Allergens, split into "contains" and "may contain" as the app shows them. */
  allergenGroups: ProductAllergens;
  /** Collapsible info sections (Ingredients, Nutritional Values, Extra Information, etc.). */
  infoSections: ProductInfoSection[];
  /** The nutrition table from the "Voedingswaarde" (or "Nährwerte") section, or empty. */
  nutritionRows: NutritionRow[];
  /** Active promotion on this product, if any. */
  promotion: ProductPromotion | null;
  /** Similar/alternative products. */
  similarProducts: SimilarProduct[];
};

/** A similar/alternative product shown on the product details page. */
export type SimilarProduct = {
  /** The selling unit ID. */
  id: string;
  /** The product name with the brand in front, e.g. "Heinz tomato frito". */
  name: string;
  /** The product image ID. */
  imageId: string;
  /** The display price in cents. */
  displayPrice: number;
  /** The unit quantity description (e.g. "6 x 300 ml • 6.6%"). */
  unitQuantity: string;
  /** The price per kilogram, litre or piece, computed from the price and `unitQuantity`, or `null` when the size has none. */
  comparisonPrice: ComparisonPrice | null;
  /** Maximum number of items that can be added to the cart; 99 from an RSC page, which doesn't send it. */
  maxCount: number;
  /** Deposit amount in cents, if applicable. */
  deposit?: number;
  /** Progressive discount price tiers. `null` or absent when no bundle pricing is available. */
  priceRanges?: PriceRange[] | null;
};

/** A similar product that costs less per kilogram, litre or piece ({@link CatalogService.getCheaperAlternatives}). */
export type CheaperAlternative = SimilarProduct & {
  comparisonPrice: ComparisonPrice;
  /** How much less it costs per unit, in cents. */
  savingPerUnit: number;
};

/** The cheaper alternatives of a product ({@link CatalogService.getCheaperAlternatives}). */
export type CheaperAlternatives = {
  productId: string;
  /** The product's own price per kilogram, litre or piece, or `null` when its package size has none. */
  comparisonPrice: ComparisonPrice | null;
  /** The similar products that cost less per unit, cheapest per unit first. */
  alternatives: CheaperAlternative[];
};

// ─── Promotions ───────────────────────────────────────────────────────────────

/** The promotions page ({@link CatalogService.getPromotions}). */
export type Promotions = {
  /** The sections in page order, e.g. the personal promotions, "Uitgelicht", one per category and the bargain bin. */
  sections: PromotionSection[];
};

/** A section of the promotions page. */
export type PromotionSection = {
  /** The section's component id, e.g. "3-campaign-promo-section_<uuid>". It changes with each campaign. */
  id: string;
  /** The section title, e.g. "Zuivel". */
  title: string;
  /** The products shown in the section. */
  products: ProductTile[];
  /** Promotions on several products, e.g. "Korting op Alpro"; {@link CatalogService.getPromotionGroup} lists their products. */
  groups: PromotionGroup[];
};

/** A promotion on several products, shown as a card on the promotions page. */
export type PromotionGroup = {
  /** The promotion group id, for {@link CatalogService.getPromotionGroup}. */
  id: string;
  /** The name, e.g. "Alpro vers". */
  name: string;
  /** The line below the name, usually an example product ("Bv. sojayoghurt"), or `null`. */
  example: string | null;
  /** The promotion, e.g. "2 voor €3.99", or `null`. */
  label: string | null;
};

/** The products of a promotion group ({@link CatalogService.getPromotionGroup}). */
export type PromotionGroupProducts = {
  /** The promotion group id. */
  id: string;
  /** The name, e.g. "Alpro vers". */
  name: string;
  /** The products in the promotion. */
  products: ProductTile[];
};

// ─── Favorites ────────────────────────────────────────────────────────────────

/** The products the customer buys, per aisle, from the app's "Favorieten" tab ({@link CatalogService.getFavorites}). */
export type Favorites = {
  /** The aisles in the app's order, also the ones without products in this response. */
  aisles: FavoritesAisle[];
};

/** An aisle of the favorites. */
export type FavoritesAisle = {
  /** The aisle id, e.g. "DAIRY", for {@link CatalogService.getFavoritesInAisle}. */
  id: string;
  /** The aisle name, e.g. "Zuivel & eieren". */
  title: string;
  /** The products the page shows for this aisle, in the app's order. */
  products: ProductTile[];
  /**
   * Whether the page shows the aisle without a link to more products. It is `false` for a long aisle,
   * and for one that loads when the user scrolls to it. {@link CatalogService.getFavoritesInAisle}
   * returns the full list, which can have a few products that the page leaves out of a short aisle.
   */
  complete: boolean;
};

// ─── Product pages ────────────────────────────────────────────────────────────

/** A row of products on a product page, e.g. "Nieuw". */
export type ProductPageSection = {
  /** The row's header, or `null` when the page shows none. */
  title: string | null;
  products: ProductTile[];
};

/**
 * A page that lists products, such as a theme page or a shop page, that a link opens
 * ({@link CatalogService.getProductPage}). Picnic serves these pages in either format: a Fusion page is read
 * into rows of product tiles; an RSC page comes as its components, with the product tiles parsed, and
 * a CMF page (most theme pages) also as its sections in `cmf` (`null` for other RSC pages).
 */
export type ProductPage = { format: "fusion"; pageId: string; title: string | null; sections: ProductPageSection[] } | { format: "rsc"; pageId: string; content: RscPageContent; cmf: CmfPage | null };
