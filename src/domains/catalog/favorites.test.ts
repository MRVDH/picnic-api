import { cmfCollector, cmfContent, resolvedEffect } from "../../pages/rsc.fixtures";
import { extractFavorites, extractFavoritesInAisle, extractRscFavorites } from "./favorites";
import { fusionHeader, fusionTile } from "./tiles.fixtures";

const tab = (aisleId: string, title: string) => ({ type: "PML", id: `aisles-segment-control-${aisleId}`, pml: { component: { type: "RICH_TEXT", markdown: title } } });

const page = {
  body: {
    type: "BLOCK",
    id: "content-container",
    children: [
      { type: "BLOCK", id: "aisle-header-container", children: [tab("FRUIT", "Fruit"), tab("DAIRY", "Zuivel & eieren"), tab("PET", "Dier")] },
      {
        type: "BLOCK",
        id: "segment-control-container",
        children: [
          { type: "BLOCK", id: "aisle-FRUIT", children: [fusionHeader("aisle-header-FRUIT", "Fruit"), fusionTile({ id: "s1", name: "Appels" }), fusionTile({ id: "s2", name: "Peren" })] },
          {
            type: "BLOCK",
            id: "aisle-DAIRY",
            children: [
              fusionHeader("aisle-header-DAIRY", "Zuivel & eieren"),
              fusionTile({ id: "s3", name: "Melk" }),
              // The promotions within an aisle load later.
              { type: "SUSPENSE", id: "campaign-grid-suspense-DAIRY", child: fusionTile({ id: "s9", name: "Actie" }) },
              { type: "PML", id: "core-vertical-tiles-more-button-pml__2" },
            ],
          },
          { type: "SUSPENSE", id: "PET", pageConfig: { id: "partial-aisle-content-wrapper", parameters: { aisle_ids: "PET", index: 2 } } },
        ],
      },
    ],
  },
};

describe("extractFavorites", () => {
  it("reads the aisles from the tabs and the products the page shows per aisle", () => {
    expect(extractFavorites(page).aisles.map((a) => [a.id, a.title, a.products.map((p) => p.id), a.complete])).toEqual([
      ["FRUIT", "Fruit", ["s1", "s2"], true],
      ["DAIRY", "Zuivel & eieren", ["s3"], false],
      ["PET", "Dier", [], false],
    ]);
  });
});

describe("extractRscFavorites", () => {
  const tile = (id: string) => ({ id, name: `Product ${id}`, displayPrice: 100 });
  const favorites = (...items: unknown[]) => ({ id: "for-you-carousel", tab_name: "Favorieten", effect_template_name: "PAGINATED_CONTAINER", items });
  const promotions = { id: "acties-carousel", tab_name: "Acties", effect_template_name: "LAZY_PAGE_LAYOUT", source: {} };
  const aisle = (id: string, title: string, block: unknown) => ({ id: `${id}-aisle`, effect_template_name: "PAGE_LAYOUT", items: [{ id: `${id}-title`, type: "section-title", title }, block] });
  const tabs = (...items: unknown[]) => ({ id: "tabs", effect_template_name: "TAB_CONTAINER", items });

  it("reads the products of each aisle's favorites tab, with the aisle ids in upper case", () => {
    const content = cmfContent("purchases-page-root", [
      cmfCollector(resolvedEffect(1, aisle("meat_fish_vega", "Vlees, vis & vega", tabs(favorites(tile("s3"), { id: "more_tile", type: "more" }), promotions)))),
      cmfCollector(
        resolvedEffect(0, aisle("fruit", "Fruit", tabs(favorites(tile("s1"), tile("s2")), promotions))),
        resolvedEffect(2, aisle("pet", "Dier", favorites(tile("s4")))),
        resolvedEffect(3, { id: "banner", effect_template_name: "PAGE_LAYOUT", items: [{ id: "row", effect_template_name: "CAROUSEL", items: [tile("s5")] }] }),
      ),
    ]);

    expect(extractRscFavorites(content).aisles.map((a) => [a.id, a.title, a.products.map((p) => p.id), a.complete])).toEqual([
      ["FRUIT", "Fruit", ["s1", "s2"], true],
      ["MEAT_FISH_VEGA", "Vlees, vis & vega", ["s3"], false],
      ["PET", "Dier", ["s4"], true],
    ]);
  });
});

describe("extractRscFavorites in an A/B test", () => {
  it("reads aisles whose layout id has a suffix", () => {
    const layout = {
      id: "meat_fish_vega-aisle-test20261221-nodiversity",
      effect_template_name: "PAGE_LAYOUT",
      items: [
        { id: "title", type: "section-title", title: "Vlees, vis & vega" },
        { id: "for-you-carousel", effect_template_name: "PAGINATED_CONTAINER", items: [{ id: "s1", name: "Product s1", displayPrice: 100 }] },
      ],
    };

    const { aisles } = extractRscFavorites(cmfContent("purchases-page-root", [cmfCollector(resolvedEffect(0, layout))]));

    expect(aisles.map((a) => [a.id, a.products.map((p) => p.id)])).toEqual([["MEAT_FISH_VEGA", ["s1"]]]);
  });
});

describe("extractFavoritesInAisle", () => {
  it("returns the product tiles of the aisle page", () => {
    const aisle = { body: { type: "BLOCK", id: "aisle-deep-dive", children: [fusionTile({ id: "s3", name: "Melk" }), fusionTile({ id: "s4", name: "Kwark" })] } };
    expect(extractFavoritesInAisle(aisle).map((p) => p.name)).toEqual(["Melk", "Kwark"]);
  });
});
