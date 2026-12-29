import crypto from "crypto";
import type HttpClient from "../../http-client";
import { ImageSize } from "../../types/common";
import {
  CategoryProducts,
  CheaperAlternatives,
  CategorySection,
  Favorites,
  Product,
  ProductPage,
  ProductTile,
  PromotionGroupProducts,
  Promotions,
  SearchOptions,
  SearchResults,
  SearchSuggestion,
  Subcategories,
} from "./types";
import { extractPromotionGroup, extractPromotions, extractRscPromotions } from "./promotions";
import { extractFavorites, extractFavoritesInAisle, extractRscFavorites } from "./favorites";
import { extractFusionSearchResults, extractSearchResults, extractSuggestions } from "./search";
import type { RscPage } from "../../pages/rsc-payload";
import { extractProductDetails, extractRscProductDetails, productDetailsPageId } from "./product";
import type { PageClient } from "../../pages/page-client";
import { decodeRscValue, findRscElementProps, parseRscPageContent } from "../../pages/rsc";
import { extractCategoryProducts, extractCategoryTree, extractSubcategories } from "./categories";
import { extractProductPage } from "./product-page";
import { extractCmfPage } from "../app/cmf-page";
import type { CmfPage } from "../app/types";
import { findCheaperAlternatives } from "./comparison-price";

/** The page of the app's search tab. */
const SEARCH_PAGE_ID = "search-page-root";
/** The search page component that holds the search parameters (search id, session id). */
const SEARCH_PARAMS_MODULE = "search-page-params/search-page-params-provider.tsx";
/** The search page component that loads the results with the `fetchSearchResults` action. */
const SEARCH_RESULTS_MODULE = "search-page-content/results/index.tsx";
/** The search page component that loads the suggestions (`fetchSuggestions`) and what the page shows before a search (`fetchSearchLanding`). */
const SEARCH_CONTENT_MODULE = "search-page-content/index.tsx";

export class CatalogService {
  constructor(
    private http: HttpClient,
    private pages: PageClient,
  ) {}

  /**
   * Returns the category tree as the app shows it (`category-tree-root`): links to promotions and
   * recipes, then the categories under "Alle categorieën". A link's `target` says which method
   * opens it.
   */
  async getCategories(): Promise<CategorySection[]> {
    return extractCategoryTree(await this.pages.getRscContent("category-tree-root"));
  }

  /**
   * Returns a category's promotions link and subcategories (`subcategory-page`).
   * @param {string} categoryId The category id of a link with target `subcategories`, e.g. "21724".
   */
  async getSubcategories(categoryId: string): Promise<Subcategories> {
    const content = await this.pages.getRscContent(`subcategory-page?category_id=${encodeURIComponent(categoryId)}`);
    return extractSubcategories(categoryId, content);
  }

  /**
   * Returns the products of a subcategory in sections, with the filters (`category-product-overview`).
   * @param {string} categoryId The category id of a link with target `products`, e.g. "21746".
   */
  async getCategoryProducts(categoryId: string): Promise<CategoryProducts> {
    const content = await this.pages.getRscContent(`category-product-overview?category_id=${encodeURIComponent(categoryId)}`);
    return extractCategoryProducts(categoryId, content);
  }

  /**
   * Returns the products on promotion in a category, in sections per promotion (`promotion-category-page`).
   * @param {string} categoryId The category id of a link with target `promotions`, e.g. "21724".
   */
  async getCategoryPromotions(categoryId: string): Promise<CategoryProducts> {
    const content = await this.pages.getRscContent(`promotion-category-page?category_id=${encodeURIComponent(categoryId)}`);
    return extractCategoryProducts(categoryId, content);
  }

  /**
   * Returns a page that lists products, such as a theme page or a shop page that a link opens
   * (`app.picnic://store/page;id=<pageId>`). A Fusion page is read into its title and rows of product tiles;
   * an RSC page is returned as its components, whose product tiles are parsed too, and when it is a
   * CMF page (most theme pages) also as its sections in `cmf`.
   * @param {string} pageId The page id with its parameters, e.g. `fresh-market-wineshop`.
   */
  async getProductPage(pageId: string): Promise<ProductPage> {
    const page = await this.pages.getPage(pageId);
    return page.format === "rsc" ? { format: "rsc", pageId, content: page.content, cmf: extractCmfPage(page.content) } : { format: "fusion", pageId, ...extractProductPage(page.page) };
  }

  /**
   * Returns the promotions page as the app shows it (`promo-page-root`): sections with products
   * and promotion groups, e.g. the personal promotions, "Uitgelicht" and one section per category.
   * Picnic serves it as RSC to picnic-api's agent; the Fusion reader stays while Picnic serves both formats.
   */
  async getPromotions(): Promise<Promotions> {
    const page = await this.pages.getPage("promo-page-root");
    return page.format === "rsc" ? extractRscPromotions(page.content) : extractPromotions(page.page);
  }

  /**
   * Returns the products of a promotion on several products (`promo-group-deep-dive`).
   * @param {string} groupId The id of a {@link PromotionGroup}, from {@link getPromotions}.
   */
  async getPromotionGroup(groupId: string): Promise<PromotionGroupProducts> {
    const content = await this.pages.getRscContent(`promo-group-deep-dive?promo_group_id=${encodeURIComponent(groupId)}`);
    return extractPromotionGroup(groupId, content);
  }

  /**
   * Returns the products the customer buys, per aisle, as the app's "Favorieten" tab shows them
   * (`purchases-page-root`). Long aisles and the last aisles are incomplete (`complete: false`);
   * {@link getFavoritesInAisle} returns an aisle's full list. Picnic serves the page as RSC; the Fusion
   * reader stays for accounts that still get a Fusion page.
   */
  async getFavorites(): Promise<Favorites> {
    const page = await this.pages.getPage("purchases-page-root");
    return page.format === "rsc" ? extractRscFavorites(page.content) : extractFavorites(page.page);
  }

  /**
   * Returns all products the customer buys in one aisle (`aisle-deep-dive`).
   * @param {string} aisleId The id of a {@link FavoritesAisle}, e.g. "DAIRY".
   */
  async getFavoritesInAisle(aisleId: string): Promise<ProductTile[]> {
    return extractFavoritesInAisle(await this.pages.getFusionPage(`aisle-deep-dive?aisle_id=${encodeURIComponent(aisleId)}`));
  }

  /**
   * Searches the way the app does: it fetches the search page (`search-page-results`), which
   * Picnic serves in either format.
   *
   * - A Fusion page has the results in it: products, or recipes in the `"MEALS"` context. For
   *   another sort order the app reloads the page with `selected_sorting`, and so does this method.
   * - An RSC page has the search parameters; its `fetchSearchResults` server action returns the
   *   results, products and recipes together.
   * @param {string} query The keywords to search for.
   * @param {SearchOptions} [options] The sort order and the context the search is opened from.
   */
  async getSearchResults(query: string, options: SearchOptions = {}): Promise<SearchResults> {
    const contextParams = options.context === "MEALS" ? "&page_context=MEALS&is_recipe=true" : "";
    const pageId = `search-page-results?search_term=${encodeURIComponent(query)}${contextParams}`;
    const loaded = await this.pages.load(pageId);
    if (loaded.format === "rsc") return this.getRscSearchResults(loaded.payload, query, options);

    const results = extractFusionSearchResults(loaded.page, query);
    if (!options.sorting || !results.products || results.products.selectedSorting === options.sorting) return results;
    return extractFusionSearchResults(await this.pages.getFusionPage(`${pageId}&selected_sorting=${encodeURIComponent(options.sorting)}`), query);
  }

  /** Runs the `fetchSearchResults` action of an RSC search page with the page's search parameters. */
  private async getRscSearchResults(page: RscPage, query: string, options: SearchOptions): Promise<SearchResults> {
    const params = findRscElementProps(page, SEARCH_PARAMS_MODULE)[0]?.params as Record<string, unknown> | undefined;
    if (!params) throw new Error("The search page has no search parameters");

    const actionId = await this.pages.findServerActionId(page, SEARCH_RESULTS_MODULE, "fetchSearchResults");
    if (!actionId) throw new Error("The search page has no fetchSearchResults action");

    // The same argument the app's results component passes (search-page-content/results/index.tsx).
    const results = await this.pages.runServerAction(
      actionId,
      [
        {
          dayOffset: params.dayOffset,
          entityType: params.requestedEntityType,
          pageNavigationContext: params.pageNavigationContext,
          requestedSorting: options.sorting ?? "RELEVANCE",
          searchId: params.searchId,
          searchQuery: query,
          searchSessionId: params.searchSessionId,
        },
      ],
      page.version,
    );
    const root = decodeRscValue(results, results.rows["0"]);
    if (!Array.isArray(root) || root[0] !== "$") throw new Error("Unexpected fetchSearchResults response");
    return extractSearchResults((root[3] ?? {}) as Record<string, unknown>);
  }

  /**
   * Returns what the app's search tab shows before a search: the shortcuts ("Snel naar") and the
   * stores ("Alle winkels"). The app loads it with the `fetchSearchLanding` server action of the
   * search page (`search-page-root`).
   * @returns The landing as a {@link CmfPage}, or `null` for accounts whose search tab has no such
   * landing; those see the category tree (`getCategories`).
   */
  async getSearchLanding(): Promise<CmfPage | null> {
    const loaded = await this.pages.load(SEARCH_PAGE_ID);
    if (loaded.format === "fusion") return null;

    const page = loaded.payload;
    const actionId = await this.pages.findServerActionId(page, SEARCH_CONTENT_MODULE, "fetchSearchLanding");
    if (!actionId) return null;
    // The app passes the page context, which the search tab doesn't have.
    const landing = await this.pages.runServerAction(actionId, [null], page.version);
    // The theme colors are in the page, not in the action's response.
    const { tokens } = parseRscPageContent(SEARCH_PAGE_ID, page);
    return extractCmfPage({ ...parseRscPageContent(SEARCH_PAGE_ID, landing), tokens });
  }

  /**
   * Returns suggestions for a search term the way the app does while the user types: with the
   * `fetchSuggestions` server action of the search page (`search-page-index`). Terms the user
   * searched for before are among them. An empty query has no suggestions.
   *
   * Accounts that get the search page as Fusion have no such action; for those this uses `/suggest`,
   * the route the app called before 1.254.0.
   * @param {string} query The keywords for suggestions.
   */
  async getSuggestions(query: string): Promise<SearchSuggestion[]> {
    const loaded = await this.pages.load("search-page-index");
    if (loaded.format === "fusion") return extractSuggestions(await this.http.sendRequest<null, unknown>("GET", `/suggest?search_term=${encodeURIComponent(query)}`));

    const page = loaded.payload;
    const actionId = await this.pages.findServerActionId(page, SEARCH_CONTENT_MODULE, "fetchSuggestions");
    if (!actionId) throw new Error("The search page has no fetchSuggestions action");
    // The same arguments the app's suggestions component passes (search-page-content/suggestions/index.tsx):
    // it makes both ids itself, a session id when the search bar gets focus and a search id per request.
    const suggestions = await this.pages.runServerAction(actionId, [query, { searchId: crypto.randomUUID(), searchSessionId: crypto.randomUUID() }], page.version);
    return extractSuggestions(decodeRscValue(suggestions, suggestions.rows["0"]));
  }

  /**
   * Returns a product as the app's product page shows it (`product-details-page-root`): name,
   * prices, price tiers, promotions, images, the information sections, nutrition and allergens.
   * Picnic serves the page as RSC; the Fusion reader stays while older agents still get a Fusion page.
   *
   * @param {string} productId The product ID to fetch details for.
   * @throws {ProductNotFoundError} When the product doesn't exist or isn't available at the user's location.
   */
  async getProduct(productId: string): Promise<Product> {
    const page = await this.pages.getPage(productDetailsPageId(productId));
    return page.format === "rsc" ? extractRscProductDetails(productId, page.content, this.http.countryCode) : extractProductDetails(productId, page.page);
  }

  /**
   * Returns the similar products of a product that cost less per kilogram, litre or piece, the way a
   * customer compares shelf labels. The app has no such list; this reads the similar products on the
   * product page (one request) and compares their {@link ComparisonPrice}s.
   * @param {string} productId The product ID, e.g. a cart line's `productId`.
   * @throws {ProductNotFoundError} When the product doesn't exist or isn't available at the user's location.
   */
  async getCheaperAlternatives(productId: string): Promise<CheaperAlternatives> {
    const product = await this.getProduct(productId);
    return { productId, comparisonPrice: product.comparisonPrice, alternatives: findCheaperAlternatives(product) };
  }

  /**
   * Returns the URL of a product image, e.g. for an `<img>` or a chat message. The images don't
   * need the auth key, so the URL works outside this client.
   * @param {string} imageId The image id, e.g. `ProductTile.imageId`.
   * @param {ImageSize} [size="medium"] The size of the image.
   */
  getImageUrl(imageId: string, size: ImageSize = "medium"): string {
    const staticUrl = this.http.url.split("/api/")[0];
    return `${staticUrl}/static/images/${encodeURIComponent(imageId)}/${size}.png`;
  }

  /**
   * Returns a product image as PNG bytes.
   * @param {string} imageId The image id to retrieve.
   * @param {ImageSize} size The size of the image to return.
   */
  getImage(imageId: string, size: ImageSize): Promise<ArrayBuffer> {
    return this.http.sendRequest<null, ArrayBuffer>("GET", this.getImageUrl(imageId, size), null, { binary: true });
  }

  /**
   * Returns a product image as a data URI.
   * @param {string} imageId The image id to retrieve.
   * @param {ImageSize} size The size of the image to return.
   */
  async getImageAsDataUri(imageId: string, size: ImageSize): Promise<string> {
    const bytes = new Uint8Array(await this.getImage(imageId, size));
    let binary = "";
    for (const byte of bytes) binary += String.fromCharCode(byte);
    return `data:image/png;base64,${btoa(binary)}`;
  }
}
