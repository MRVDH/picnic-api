import HttpClient from "../../http-client";
import { CatalogService } from "./service";
import type { PageClient } from "../../pages/page-client";
import { parseRscPageContent, parseRscPayload } from "../../pages/rsc";
import { ProductNotFoundError } from "../../errors/product-not-found-error";
import { productDetailsPageId } from "./product";

/** A PageClient stand-in that serves a search page and an empty action result. */
function fakeRsc() {
  const searchPage = parseRscPayload(
    ['1:I["./pages/search/search-page-params/search-page-params-provider.tsx",["c"],"P"]', '0:["$","$L1",null,{"params":{"searchId":"id-1","searchSessionId":"session-1","searchTerm":"pasta"}}]'].join(
      "\n",
    ),
  );
  return {
    load: jest.fn().mockResolvedValue({ format: "rsc", pageId: "search-page-results", payload: { ...searchPage, version: "v1" } }),
    findServerActionId: jest.fn().mockResolvedValue("act_fetchSearchResults_1"),
    runServerAction: jest.fn().mockResolvedValue(parseRscPayload('0:["$","$L2",null,{"searchQuery":"pasta","storeResults":{}}]')),
  };
}

describe("CatalogService.getSearchResults", () => {
  it("opens the search page and runs the action with the page's search parameters", async () => {
    const rsc = fakeRsc();
    const catalog = new CatalogService(new HttpClient(), rsc as unknown as PageClient);

    const results = await catalog.getSearchResults("pasta");

    expect(rsc.load).toHaveBeenCalledWith("search-page-results?search_term=pasta");
    expect(rsc.runServerAction).toHaveBeenCalledWith(
      "act_fetchSearchResults_1",
      [expect.objectContaining({ searchId: "id-1", searchSessionId: "session-1", searchQuery: "pasta", requestedSorting: "RELEVANCE" })],
      "v1",
    );
    expect(results.query).toBe("pasta");
  });

  it("sends the cookbook's page parameters for the MEALS context", async () => {
    const rsc = fakeRsc();
    const catalog = new CatalogService(new HttpClient(), rsc as unknown as PageClient);

    await catalog.getSearchResults("pasta", { context: "MEALS", sorting: "PRICE" });

    expect(rsc.load).toHaveBeenCalledWith("search-page-results?search_term=pasta&page_context=MEALS&is_recipe=true");
    expect(rsc.runServerAction.mock.calls[0][1][0].requestedSorting).toBe("PRICE");
  });
});

describe("CatalogService.getSearchLanding", () => {
  it("runs the fetchSearchLanding action of the search tab and reads its sections", async () => {
    const rsc = fakeRsc();
    rsc.findServerActionId.mockResolvedValue("act_fetchSearchLanding_1");
    const theme = '9:I["./theme-provider.tsx",["c"],"T"]\n0:["$","$L9",null,{"theme":{"tokenRegistry":{},"legacyColors":{"YELLOW2":"#FFE16B"}}}]';
    rsc.load.mockResolvedValue({ format: "rsc", pageId: "search-page-root", payload: { ...parseRscPayload(theme), version: "v1" } });
    const effects = [
      { type: "RESOLVED", componentIndex: 0, rootIndex: 0, component: { id: "stores_title", type: "section-title", title: "Alle winkels" } },
      { type: "RESOLVED", componentIndex: 1, rootIndex: 0, component: { id: "stores", effect_template_name: "LIST", items: [{ id: "store-meals", type: "list-item", title: "Recepten" }] } },
    ];
    rsc.runServerAction.mockResolvedValue(
      parseRscPayload(
        [
          '1:I["./streaming-data-collector.tsx",["c"],"C"]',
          '2:I["./cmf-effect-chunk-list.tsx",["c"],"L"]',
          `0:["$","$L1",null,{"index":0,"data":${JSON.stringify(effects)},"children":["$","$L2",null,{}]}]`,
        ].join("\n"),
      ),
    );
    const catalog = new CatalogService(new HttpClient(), rsc as unknown as PageClient);

    const landing = await catalog.getSearchLanding();

    expect(rsc.load).toHaveBeenCalledWith("search-page-root");
    expect(rsc.runServerAction).toHaveBeenCalledWith("act_fetchSearchLanding_1", [null], "v1");
    expect(landing?.tokens).toEqual({ YELLOW2: "#FFE16B" });
    expect(landing?.sections).toMatchObject([{ title: { text: "Alle winkels" }, blocks: [{ type: "list", items: [{ type: "link", link: { id: "store-meals", title: "Recepten" } }] }] }]);
  });

  it("returns null when the search page has no landing action", async () => {
    const rsc = fakeRsc();
    rsc.findServerActionId.mockResolvedValue(null);
    expect(await new CatalogService(new HttpClient(), rsc as unknown as PageClient).getSearchLanding()).toBeNull();
  });
});

describe("CatalogService.getSuggestions", () => {
  const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
  const suggestion = (text: string, origin: string) => ({ suggestion: text, origin, rank: 1, searchQuery: "melk" });

  it("runs the fetchSuggestions action of the search page and returns each text once", async () => {
    const rsc = fakeRsc();
    rsc.findServerActionId.mockResolvedValue("act_fetchSuggestions_1");
    rsc.runServerAction.mockResolvedValue(parseRscPayload(`0:${JSON.stringify([suggestion("melk", "HISTORY"), suggestion("melk", "DEFAULT"), suggestion("volle melk", "DEFAULT")])}`));
    const catalog = new CatalogService(new HttpClient(), rsc as unknown as PageClient);

    expect(await catalog.getSuggestions("melk")).toEqual([
      { type: "SEARCH_SUGGESTION", id: "melk", suggestion: "melk", origin: "HISTORY" },
      { type: "SEARCH_SUGGESTION", id: "volle melk", suggestion: "volle melk", origin: "DEFAULT" },
    ]);
    expect(rsc.runServerAction).toHaveBeenCalledWith("act_fetchSuggestions_1", ["melk", { searchId: expect.stringMatching(uuid), searchSessionId: expect.stringMatching(uuid) }], "v1");
  });

  it("uses /suggest when the search page is a Fusion page", async () => {
    const http = new HttpClient();
    const sendRequest = jest.spyOn(http, "sendRequest").mockResolvedValue([{ type: "SEARCH_SUGGESTION", id: "milch", suggestion: "milch" }]);
    const pages = { load: jest.fn().mockResolvedValue({ format: "fusion", pageId: "search-page-index", page: {} }) };
    const catalog = new CatalogService(http, pages as unknown as PageClient);

    expect(await catalog.getSuggestions("milch")).toEqual([{ type: "SEARCH_SUGGESTION", id: "milch", suggestion: "milch", origin: "DEFAULT" }]);
    expect(sendRequest).toHaveBeenCalledWith("GET", "/suggest?search_term=milch");
  });
});

describe("CatalogService.getSearchResults on a Fusion search page", () => {
  /** A Fusion search page with products, sorted by `sorting`. */
  const fusionSearchPage = (sorting: string) => ({
    layout: { type: "STATE_BOUNDARY", id: "searchState", state: { selectedEntityType: "SELLING_UNIT", selectedSorting: sorting, sections: [], sellingUnitIdsByFacetIds: {} } },
  });
  const fakeFusion = () => ({
    load: jest.fn().mockResolvedValue({ format: "fusion", pageId: "search-page-results", page: fusionSearchPage("RELEVANCE") }),
    getFusionPage: jest.fn().mockResolvedValue(fusionSearchPage("PRICE")),
    runServerAction: jest.fn(),
  });

  it("reads the results from the page, without a server action", async () => {
    const pages = fakeFusion();
    const catalog = new CatalogService(new HttpClient(), pages as unknown as PageClient);

    const results = await catalog.getSearchResults("milch");

    expect(results.products?.selectedSorting).toBe("RELEVANCE");
    expect(pages.getFusionPage).not.toHaveBeenCalled();
    expect(pages.runServerAction).not.toHaveBeenCalled();
  });

  it("reloads the page with selected_sorting for another sort order, like the app's sort options", async () => {
    const pages = fakeFusion();
    const catalog = new CatalogService(new HttpClient(), pages as unknown as PageClient);

    const results = await catalog.getSearchResults("milch", { sorting: "PRICE" });

    expect(pages.getFusionPage).toHaveBeenCalledWith("search-page-results?search_term=milch&selected_sorting=PRICE");
    expect(results.products?.selectedSorting).toBe("PRICE");
  });
});

describe("CatalogService.getProduct", () => {
  const pageId = productDetailsPageId("s1");

  it("reads an RSC product page with the RSC reader, with the texts of the client's country", async () => {
    const content = parseRscPageContent(
      pageId,
      parseRscPayload(
        ['1:I["./pages/product-details/product-details-content.tsx",["c"],"ProductDetailsContent"]', '0:["$","$L1",null,{"viewModel":{"headerTitle":"Halfvolle melk","isOrganic":true}}]'].join("\n"),
      ),
    );
    const pages = { getPage: jest.fn().mockResolvedValue({ format: "rsc", pageId, content }) };
    const catalog = new CatalogService(new HttpClient({ countryCode: "DE" }), pages as unknown as PageClient);

    const product = await catalog.getProduct("s1");

    expect(pages.getPage).toHaveBeenCalledWith(pageId);
    expect(product).toMatchObject({ id: "s1", name: "Halfvolle melk", labels: [{ text: "Bio" }] });
  });

  it("reads a Fusion product page with the Fusion reader", async () => {
    // The Fusion reader throws a ProductNotFoundError for a page without its main container.
    const fallback = { layout: { id: "product-details-page-fallback" } };
    const pages = { getPage: jest.fn().mockResolvedValue({ format: "fusion", pageId, page: fallback }) };
    const catalog = new CatalogService(new HttpClient(), pages as unknown as PageClient);

    await expect(catalog.getProduct("s1")).rejects.toThrow(ProductNotFoundError);
  });
});

describe("CatalogService.getImageUrl", () => {
  it("builds the static image URL of the country, medium by default", () => {
    const catalog = new CatalogService(new HttpClient({ countryCode: "DE" }), {} as PageClient);

    expect(catalog.getImageUrl("abc123")).toBe("https://storefront-prod.de.picnicinternational.com/static/images/abc123/medium.png");
    expect(catalog.getImageUrl("abc123", "small")).toBe("https://storefront-prod.de.picnicinternational.com/static/images/abc123/small.png");
  });
});
