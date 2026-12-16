import { cmfCollector, cmfContent, resolvedEffect } from "../../pages/rsc.fixtures";
import { extractRscRecipeOverview } from "./overview";

const recipe = (id: string) => ({
  id,
  type: "selling-group",
  sellableType: "SELLING_GROUP",
  image: { imageId: `recipes/${id}` },
  text: { title: { text: `Recipe ${id}` }, tags: [{ text: "20 min" }] },
});
const title = (text: string) => ({ id: text, type: "section-title", title: text });
const tab = (name: string, ...items: unknown[]) => ({ id: name, tab_name: name, effect_template_name: "SWIPEABLE_STACK_CONTAINER", items });
const layout = (id: string, ...items: unknown[]) => ({ id, effect_template_name: "PAGE_LAYOUT", items });
const link = (name: string, target: string) => ({ id: name, type: "list-item", title: name, image: `image-${name}`, deeplink: `app.picnic://store/page;id=${target}` });

describe("extractRscRecipeOverview", () => {
  it("reads the recipes of the selected pills and the category tree", () => {
    const content = cmfContent("meals-page-root", [
      cmfCollector(
        resolvedEffect(0, layout("favorites", { id: "favorites", effect_template_name: "TAB_CONTAINER", items: [tab("Opnieuw bestellen", recipe("a")), tab("Bewaard", recipe("b"))] })),
        resolvedEffect(1, layout("banner", { id: "banner", effect_template_name: "LIST", items: [{ id: "card", type: "campaign", imageId: "img" }] })),
        resolvedEffect(2, layout("fresh", title("Picnic Kookt"), { id: "fresh", effect_template_name: "SWIPEABLE_STACK_CONTAINER", items: [recipe("c")] })),
        resolvedEffect(
          3,
          layout("category_tree", title("Alle maaltijden"), title("Vaak gezocht"), {
            id: "often",
            effect_template_name: "LIST",
            items: [link("Pasta", "meals-category-page,category_id=c1"), link("Gnocchi & orzo", "meals-category-group-page,group_name=Gnocchi%20%26%20orzo"), link("Promoties", "promo-page-root")],
          }),
        ),
      ),
    ]);

    const overview = extractRscRecipeOverview(content);

    expect(overview.sections.map((section) => [section.title, section.pill, section.recipes.map((r) => r.id)])).toEqual([
      ["", "Opnieuw bestellen", ["a"]],
      ["Picnic Kookt", null, ["c"]],
    ]);
    expect(overview.categorySections).toEqual([
      {
        title: "Vaak gezocht",
        categories: [
          { type: "category", id: "c1", name: "Pasta", imageId: "image-Pasta" },
          { type: "group", id: "Gnocchi & orzo", name: "Gnocchi & orzo", imageId: "image-Gnocchi & orzo" },
        ],
      },
    ]);
  });
});
