import type HttpClient from "../../http-client";
import type { PageClient } from "../../pages/page-client";
import type { Page } from "../../pages/types";
import { CmfPage, RawBootstrapData, RawDeeplinkResolution, MessageDisplayPosition, RawMessages } from "./types";
import { extractCmfPage } from "./cmf-page";

const HOME_PAGE_ID = "home_page_root";

export class AppService {
  constructor(
    private http: HttpClient,
    private pages: PageClient,
  ) {}

  /**
   * Returns the bootstrap data; tab bar configuration, third-party SDK configs, and feature flags.
   */
  getBootstrapData(): Promise<RawBootstrapData> {
    return this.http.sendRequest<null, RawBootstrapData>("GET", `/bootstrap`);
  }

  /**
   * Returns a page by its page id, in the format Picnic serves it: a Fusion page, or for pages on
   * Picnic's newer page platform an RSC page parsed into its components (see `RscPageContent`).
   * The format depends on the page and the `x-picnic-agent` version, and Picnic is moving more
   * pages to RSC, so check `format`. One request either way.
   *
   * Pages known to be RSC: `home_page_root`, `category-tree-root`, `subcategory-page?category_id=<id>`,
   * `category-product-overview?category_id=<id>`, `promotion-category-page?category_id=<id>`,
   * `profile-root`, `promo-page-root`, `promo-group-deep-dive?promo_group_id=<id>`,
   * `search-page-results?search_term=<term>`, `search-page-root`, `search-page-index`, `meals-page-root`,
   * `meals-category-page`, `meals-category-group-page`, `purchases-page-root`,
   * `purchased-deep-dive-page`, `basket-recommendations-root`,
   * `unavailability-replacements-page-root`, `product-details-page-root?id=<selling_unit_id>`,
   * `selling-group-details-page?selling_group_id=<id>`, `selling-group-component-edit-page`,
   * `saved-deep-dive-page` and most theme pages.
   *
   * Of these, `home_page_root`, `promo-page-root`, `meals-page-root`, `purchases-page-root`, the theme pages
   * and pages such as `nl-stats-2026` are CMF pages: their content is data that one client component renders, not a
   * tree of components. `getHomePage` and `catalog.getProductPage` read them into a {@link CmfPage}.
   *
   * Pages known to be Fusion: `cookbook-page-content`,
   * `slot-selector-root`, `parcels-overview-page-root`, `aisle-deep-dive?aisle_id=<id>` and
   * `parcel-tracking-page-root?parcel_id=<id>`.
   * @param {string} pageId The page id, optionally with query params, e.g. `cookbook-page-content`.
   */
  getPage(pageId: string): Promise<Page> {
    return this.pages.getPage(pageId);
  }

  /**
   * Returns the home page as the app's "Ontdek" tab shows it (`home_page_root`): the sections Picnic
   * picks for the customer, such as campaign cards, rows of products and recipes, the loyalty points
   * card, the personal promotions and the shortcuts. The page is a CMF page (see {@link CmfPage}).
   * @throws {UnexpectedPageFormatError} When Picnic serves the page as a Fusion page.
   */
  async getHomePage(): Promise<CmfPage> {
    const page = extractCmfPage(await this.pages.getRscContent(HOME_PAGE_ID));
    if (!page) throw new Error(`Page "${HOME_PAGE_ID}" is an RSC page without CMF content.`);
    return page;
  }

  /**
   * Resolves a Picnic deeplink URL to its target resource.
   * The app uses this to handle universal links and custom scheme URIs
   * (e.g. URLs like `https://picnic.app/nl/deeplink/...`).
   * @param {string} url The deeplink URL to resolve.
   */
  resolveDeeplink(url: string): Promise<RawDeeplinkResolution> {
    return this.http.sendRequest<RawDeeplinkResolution, RawDeeplinkResolution>("POST", `/deeplink/resolve`, { url }, { includePicnicHeaders: true });
  }

  /**
   * Returns popup messages in the app (e.g. post-delivery satisfaction prompts,
   * message bar notifications, order-confirmation cards).
   * @param {MessageDisplayPosition[]} [displayPositions] Optional filter by display position(s).
   */
  getMessages(displayPositions?: MessageDisplayPosition[]): Promise<RawMessages> {
    const query = displayPositions?.length ? `?${displayPositions.map((p) => `display_position=${encodeURIComponent(p)}`).join("&")}` : "";
    return this.http.sendRequest<null, RawMessages>("GET", `/messages${query}`, null, { includePicnicHeaders: true });
  }
}
