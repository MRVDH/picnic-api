import type { RscNode, RscPageContent } from "../../pages/types";
import { extractCmfPage } from "./cmf-page";

const node = (component: string, props: Record<string, unknown> = {}, children: RscNode[] = []): RscNode => ({ id: component, component, modulePath: `./${component}.tsx`, props, children });

/** A CMF page whose collectors carry the given effects, the way the home page streams them. */
function cmfContent(...effects: unknown[]): RscPageContent {
  const collectors = effects.map((effect, index) => node("streaming-data-collector", { data: [effect], index }));
  return {
    pageId: "home_page_root",
    tokens: { YELLOW2: "#FFE16B" },
    nodes: [node("page-route-provider", {}, [node("streaming-data-collector", { eager: true }, collectors), node("cmf-effect-chunk-list", { pageCtx: {} })])],
  };
}

const resolved = (componentIndex: number, component: unknown) => ({ type: "RESOLVED", componentIndex, rootIndex: 0, component });
const tile = (id: string) => ({ id, name: `Product ${id}`, imageId: `img-${id}`, displayPrice: 199, unitQuantity: "1 stuk", labels: [] });
const openDeeplink = (slot: string, deeplink: string) => ({ slots: { [slot]: { actions: [{ type: "open-deeplink", payload: { deeplink } }] } } });

describe("extractCmfPage", () => {
  it("reads the sections in page order and leaves out failed, empty and unknown effects", () => {
    const content = cmfContent(
      resolved(4, {
        id: "usuals",
        effect_template_name: "PAGE_LAYOUT",
        items: [
          { id: "usuals_title", type: "section-title", title: "Opnieuw bestellen", variant: "LARGE", navigation: { deeplink: "app.picnic://store/page;id=purchases-page-root" } },
          {
            id: "usuals_content",
            effect_template_name: "CAROUSEL",
            density: "compact",
            items: [
              tile("s1"),
              {
                id: "usuals_more",
                type: "more",
                text: "Bekijk alles",
                totalItemsCount: 28,
                previewItems: [{ imageId: "p1" }],
                interaction: openDeeplink("tilePress", "app.picnic://store/page;id=purchases-page-root"),
              },
              { id: "unknown", type: "gift-tile" },
            ],
          },
        ],
      }),
      { type: "FAILED", componentIndex: 2, error: { message: "" } },
      resolved(3, null),
      resolved(0, { effect_template_name: "ACTION_BAR", items: [{ type: "SLOT_SELECTOR_BUTTON", text: "Kies je bezorgmoment" }] }),
      resolved(1, {
        id: "hero",
        effect_template_name: "PAGE_LAYOUT",
        items: [
          {
            id: "hero_content",
            effect_template_name: "CAROUSEL",
            density: "featured",
            items: [
              {
                id: "card-1",
                type: "campaign",
                imageId: "img-card",
                title: "#(WHITE)Wij bezorgen\nkerst#(WHITE)",
                subtitle: "",
                copyPlacement: "TOP",
                aspectRatio: "0.88:1",
                deeplink: "",
                interaction: openDeeplink("cardPress", "nl.picnic-supermarkt://store/page;id=theme-page-x"),
              },
            ],
          },
        ],
      }),
    );

    const page = extractCmfPage(content);

    expect(page?.tokens).toEqual({ YELLOW2: "#FFE16B" });
    expect(page?.sections).toEqual([
      {
        id: "hero_content",
        title: null,
        blocks: [
          {
            type: "carousel",
            id: "hero_content",
            density: "featured",
            items: [
              {
                type: "card",
                card: {
                  id: "card-1",
                  imageId: "img-card",
                  title: "Wij bezorgen\nkerst",
                  subtitle: null,
                  textColor: "WHITE",
                  textPosition: "top",
                  aspectRatio: 0.88,
                  deeplink: "nl.picnic-supermarkt://store/page;id=theme-page-x",
                },
              },
            ],
          },
        ],
      },
      {
        id: "usuals_title",
        title: { text: "Opnieuw bestellen", deeplink: "app.picnic://store/page;id=purchases-page-root", label: null, laurel: null, large: true },
        blocks: [
          {
            type: "carousel",
            id: "usuals_content",
            density: "compact",
            items: [
              { type: "product", product: tile("s1") },
              { type: "more", more: { id: "usuals_more", text: "Bekijk alles", deeplink: "app.picnic://store/page;id=purchases-page-root", imageIds: ["p1"], totalCount: 28 } },
            ],
          },
        ],
      },
    ]);
  });

  it("starts a section at a title outside a layout and adds the effects after it", () => {
    const content = cmfContent(
      resolved(0, { id: "intro", effect_template_name: "TEXT_BLOCK", markdown: "**Melkboer**", font_size: 28 }),
      resolved(1, { id: "shortcuts_title", type: "section-title", title: "Snel naar", interaction: { slots: {} } }),
      resolved(2, {
        id: "shortcuts",
        effect_template_name: "LIST",
        items: [
          {
            id: "l1",
            type: "list-item",
            title: "Alle acties",
            image: "img-l1",
            deeplink: "app.picnic://store/page;id=promo-page-root",
            label: { title: "1100+ producten", backgroundColor: "YELLOW2", textColor: "BLACK" },
          },
          { id: "l2", type: "list-item", title: "Onze", image: "img-l2", deeplink: "app.picnic://store/page;id=theme", laurelLeaf: { text: "Versmarkt" } },
        ],
      }),
      resolved(3, { effect_template_name: "DIVIDER" }),
    );

    expect(extractCmfPage(content)?.sections).toEqual([
      { id: "intro", title: null, blocks: [{ type: "text", id: "intro", text: "Melkboer", fontSize: 28 }] },
      {
        id: "shortcuts_title",
        title: { text: "Snel naar", deeplink: null, label: null, laurel: null, large: false },
        blocks: [
          {
            type: "list",
            id: "shortcuts",
            density: null,
            items: [
              {
                type: "link",
                link: {
                  id: "l1",
                  title: "Alle acties",
                  imageId: "img-l1",
                  deeplink: "app.picnic://store/page;id=promo-page-root",
                  label: { text: "1100+ producten", backgroundColor: "YELLOW2", textColor: "BLACK" },
                  laurel: null,
                },
              },
              { type: "link", link: { id: "l2", title: "Onze", imageId: "img-l2", deeplink: "app.picnic://store/page;id=theme", label: null, laurel: "Versmarkt" } },
            ],
          },
          { type: "divider" },
        ],
      },
    ]);
  });

  it("reads the title slots, the loyalty points card, the personal promotions and recipe tiles", () => {
    const content = cmfContent(
      resolved(0, {
        effect_template_name: "LOYALTY_POINTS_TRACKER",
        header: { id: "loyalty_header", type: "section-title", title: "Spaaractie", navigation: { deeplink: "app.picnic://store/page;id=loyalty-page" } },
        viewModel: {
          backgroundImageId: "picnic-page/bg",
          headline: { prefix: "Spaar voor", highlight: "keukenfavorieten" },
          points: 84,
          pointsLabel: { prefix: "Je hebt", suffix: "spaarpunten" },
          footer: { message: "Nog 6 dagen om punten te sparen", iconImageId: "picnic-page/icon" },
        },
      }),
      resolved(1, {
        id: "deals",
        effect_template_name: "PAGE_LAYOUT",
        items: [
          {
            id: "deals_title",
            type: "section-title",
            title: "van de week",
            variant: "LARGE",
            slots: { leading: [{ type: "LABEL", text: "Acties", colorScheme: "promo" }], trailing: [{ type: "LAUREL_LEAF", text: "Versmarkt" }] },
          },
          {
            id: "promo_box",
            effect_template_name: "PROMOBOX",
            title: "Keuzekorting",
            deeplink: "app.picnic://store/page;id=promo-page-root",
            counter: { maxActivations: 10 },
            activationSnapshot: { remainingActivations: 7 },
            items: [tile("s2")],
          },
          {
            id: "recipes",
            effect_template_name: "CAROUSEL",
            items: [{ id: "r1", type: "selling-group", sellableType: "SELLING_GROUP", image: { imageId: "recipes/r1" }, text: { title: { text: "Curry" }, tags: [{ text: "30 min" }] } }],
          },
        ],
      }),
    );

    const [loyalty, deals] = extractCmfPage(content)?.sections ?? [];

    expect(loyalty).toEqual({
      id: "loyalty_header",
      title: { text: "Spaaractie", deeplink: "app.picnic://store/page;id=loyalty-page", label: null, laurel: null, large: false },
      blocks: [
        {
          type: "loyaltyTracker",
          backgroundImageId: "picnic-page/bg",
          headline: { prefix: "Spaar voor", highlight: "keukenfavorieten" },
          points: 84,
          pointsLabel: { prefix: "Je hebt", suffix: "spaarpunten" },
          footer: { message: "Nog 6 dagen om punten te sparen", iconImageId: "picnic-page/icon" },
        },
      ],
    });
    expect(deals.title).toEqual({ text: "van de week", deeplink: null, label: "Acties", laurel: "Versmarkt", large: true });
    expect(deals.blocks[0]).toEqual({
      type: "personalPromotions",
      id: "promo_box",
      title: "Keuzekorting",
      deeplink: "app.picnic://store/page;id=promo-page-root",
      remaining: 7,
      max: 10,
      items: [{ type: "product", product: tile("s2") }],
    });
    expect(deals.blocks[1]).toMatchObject({ type: "carousel", items: [{ type: "recipe", recipe: { id: "r1", name: "Curry", imageId: "recipes/r1", tags: ["30 min"], cookingTimeMinutes: 30 } }] });
  });

  it("returns null for an RSC page that isn't a CMF page", () => {
    expect(extractCmfPage({ pageId: "profile-root", tokens: {}, nodes: [node("page-route-provider", {}, [node("menu-list")])] })).toBeNull();
  });
});
