import { rscNode } from "../../pages/rsc.fixtures";
import type { RscPageContent } from "../../pages/types";
import { extractFusionIngredientEditor, extractRscIngredientEditor } from "./ingredient-editor";
import { extractRscRecipeDetails } from "./rsc-recipe";

const page = (component: string, props: Record<string, unknown>): RscPageContent => ({
  pageId: "page",
  tokens: {},
  nodes: [rscNode("page-route-provider", {}, [rscNode(component, props)])],
});

const row = (id: string, title: string, extra: Record<string, unknown> = {}) => ({
  id,
  title: { title },
  subtitle: { text: "Picnic" },
  images: { primaryImage: { imageId: `image-${id}` } },
  price: { value: 0.89, referenceValue: 0.99, label: { text: "Family" } },
  stepper: { count: 1 },
  interaction: { context: { sellableId: id }, slots: {} },
  ...extra,
});

const actions = (...list: unknown[]) => ({ slots: { press: { actions: list } } });

const recipeModel = (instructions: Record<string, unknown> = {}) => ({
  header: { creatorType: "PIM", defaultPortions: 4, portions: 2, initialFavorite: true, name: "Pasta" },
  image: { imageId: "recipes/pasta" },
  title: { name: "Pasta", description: "Met **verse** groenten", qualityCue: "Snel klaar", isRecipeOwner: false, imageHidden: false },
  content: {
    timeAndPrice: { duration: { hours: 1, minutes: 10 }, activeDuration: { minutes: 15 } },
    instructions: { steps: [{ type: "STEP", number: 1, body: "Kook de **pasta**." }], stepsPortions: 2, note: { text: "" }, ...instructions },
    ingredients: {
      items: [
        { type: "ingredient", componentId: "c1", available: true, packageAmount: "500 gram", componentAmount: "300 g", displayUnitOfMeasurement: "g", row: row("s1", "Pasta") },
        { type: "ingredient", componentId: "c2", available: false, row: row("s2", "Spitskool", { price: null, subtitle: { color: "red", text: "Morgen niet op voorraad" } }) },
        { type: "section-title", section: "cupboard" },
        {
          type: "ingredient",
          componentId: "c3",
          available: true,
          packageAmount: "85 gram",
          componentAmount: "naar smaak",
          displayUnitOfMeasurement: "naar smaak",
          row: row("s3", "Peper", {
            price: { value: 3.49 },
            interaction: { context: { sellableId: "s3" }, ...actions({ payload: { context: { SELLING_GROUP: { selling_group_component_type: "CUPBOARD" } } } }) },
          }),
        },
        {
          type: "accordion",
          kind: "nutrition",
          content: {
            rows: [
              { nutrient: "FAT", value: "26,4 g" },
              { nutrient: "FAT_SATURATED", value: "7,6 g" },
            ],
          },
        },
        {
          type: "accordion",
          kind: "allergens",
          content: {
            components: [
              { componentId: "c1", contains: [{ name: "Gluten", color: "#000" }], mayContain: ["Soja"] },
              { componentId: "c3", contains: [{ name: "Selderij" }], mayContain: [] },
            ],
          },
        },
      ],
    },
  },
  footer: {
    interaction: actions(
      { payload: { style: "impactMedium" } },
      {
        payload: {
          components: [
            { component_id: "c1", component_type: "CORE", component_swap_type: "POPULAR_SELECTION", selected_sellables: { s1: 2, s9: 1 } },
            { component_id: "c2", component_type: "CORE", component_swap_type: null, selected_sellables: { s2: 1 } },
          ],
        },
      },
    ),
  },
  selection: { initialIncludedComponentIds: ["c1", "c2"] },
});

describe("extractRscRecipeDetails", () => {
  it("reads the recipe", () => {
    const recipe = extractRscRecipeDetails("r1", page("index", { viewModel: recipeModel() }), "NL");

    expect(recipe).toMatchObject({
      id: "r1",
      name: "Pasta",
      portions: 2,
      defaultPortions: 4,
      isSaved: true,
      imageId: "recipes/pasta",
      note: null,
      tag: "Snel klaar",
      description: "Met verse groenten",
      times: [
        { label: "Totaal", value: "1 u 10 min" },
        { label: "bereidingstijd", value: "15 min" },
      ],
      cookingTimeMinutes: 70,
      steps: ["Kook de **pasta**."],
      stepsPortions: 2,
      stepsWarning: null,
      allergens: { contains: ["Gluten"], mayContain: ["Soja"] },
    });
    expect(recipe.nutritionRows.map((r) => [r.label, r.amount, r.isCategory])).toEqual([
      ["Vet", 26.4, true],
      ["waarvan verzadigd", 7.6, false],
    ]);
  });

  it("reads the ingredients, with a row per product", () => {
    const { ingredients } = extractRscRecipeDetails("r1", page("index", { viewModel: recipeModel() }), "NL");

    expect(ingredients.map((i) => [i.ingredientId, i.sellingUnitId, i.quantity, i.type, i.checked, i.price, i.neededText])).toEqual([
      ["c1", "s1", 2, "CORE", true, 89, "(300 g nodig)"],
      ["c1", "s9", 1, "CORE", true, null, "(300 g nodig)"],
      ["c2", "s2", 1, "CORE", true, null, null],
      ["c3", "s3", 1, "CUPBOARD", false, 349, "naar smaak"],
    ]);
    expect(ingredients[0]).toMatchObject({ name: "Pasta", brand: "Picnic", originalPrice: 99, promotionLabel: "Family", swapType: "POPULAR_SELECTION", unitQuantity: "500 gram", imageId: "image-s1" });
    expect(ingredients[1]).toMatchObject({ imageId: null, unitQuantity: null });
    expect(ingredients[2]).toMatchObject({ isAvailable: false, status: "UNAVAILABLE", unavailableReason: "Morgen niet op voorraad", brand: null });
  });

  it("warns when the steps are written for another number of portions", () => {
    const recipe = extractRscRecipeDetails("r1", page("index", { viewModel: recipeModel({ warningPortions: 4 }) }), "DE");

    expect(recipe.stepsPortions).toBe(4);
    expect(recipe.stepsWarning).toBe("Achtung: Das ist die ursprüngliche Kochanleitung für 4 Portionen.");
  });

  it("throws when the page has no recipe", () => {
    expect(() => extractRscRecipeDetails("r1", page("content", {}), "NL")).toThrow("isn't offered for this number of portions");
  });
});

describe("ingredient types", () => {
  it("falls back to the section when an ingredient has no type, as for an unavailable one", () => {
    const model = recipeModel();
    model.content.ingredients.items[3].row!.interaction = { context: { sellableId: "s3" }, slots: {} };

    const { ingredients } = extractRscRecipeDetails("r1", page("index", { viewModel: model }), "NL");

    expect(ingredients[ingredients.length - 1]).toMatchObject({ ingredientId: "c3", type: "CUPBOARD" });
  });
});

describe("extractRscIngredientEditor", () => {
  it("reads the ingredient's own products and the suggestions", () => {
    const viewModel = {
      editParams: { isUdr: false },
      originalQuantities: { s1: 1 },
      candidateIds: ["s1"],
      popularIds: ["s2"],
      requiredAmount: "200 g",
      sections: [
        { title: "Rijst", rows: [row("s1", "rijst", { title: { prefix: "Bio ", title: "rijst" }, available: true, suffixes: [{ text: "400 gram" }, { text: "Vegan" }] })] },
        { rows: [row("s2", "Orzo", { available: false, price: null, subtitle: { text: "Niet leverbaar" }, suffixes: [] })] },
        { rows: [] },
      ],
    };

    const editor = extractRscIngredientEditor("c1", page("editor", { viewModel }), "NL");

    expect(editor).toMatchObject({ ingredientId: "c1", neededText: "200 g volgens origineel recept", selected: { s1: 1 } });
    expect(editor.groups.map((g) => [g.type, g.title, g.options.map((o) => o.sellingUnitId)])).toEqual([
      ["OWN", "Rijst", ["s1"]],
      ["SUGGESTED", "Klanten kiezen ook", ["s2"]],
    ]);
    expect(editor.groups[0].options[0]).toMatchObject({ name: "Bio rijst", brand: "Picnic", price: 89, originalPrice: 99, unitQuantity: "400 gram", tags: ["Vegan"], isAvailable: true });
    expect(editor.groups[1].options[0]).toMatchObject({ price: null, brand: null, isAvailable: false, unavailableReason: "Niet leverbaar" });
  });

  it("keeps the ingredient's own products in an OWN group when one is also popular", () => {
    const viewModel = { candidateIds: ["s1"], popularIds: ["s1", "s2"], sections: [{ title: "Rijst", rows: [row("s1", "Rijst")] }, { rows: [row("s2", "Orzo")] }] };

    const { groups } = extractRscIngredientEditor("c1", page("editor", { viewModel }), "NL");

    expect(groups.map((g) => g.type)).toEqual(["OWN", "SUGGESTED"]);
  });

  it("throws when the page has no editor", () => {
    expect(() => extractRscIngredientEditor("c1", page("content", {}), "NL")).toThrow("no editor for ingredient c1");
  });
});

describe("extractFusionIngredientEditor", () => {
  const text = (markdown: string) => ({ type: "RICH_TEXT", markdown });
  const image = (id: string) => ({ type: "IMAGE", source: { id } });
  const tile = (id: string, ...children: unknown[]) => ({ id: `core_selling_unit_${id}_stepper_state`, children: [image("picnic-page/background"), image(`image-${id}`), ...children] });

  it("reads the groups, the selection and the tiles", () => {
    const fusion = {
      children: [
        { id: "SellingGroupComponentEditingRootState", state: { originallySelectedSellingUnits: { s1: 1 } } },
        { id: "ingredient-editing-header", children: [text("Zutat anpassen"), text("125 g nach dem Originalrezept")] },
        { id: "editable-selling-unit-list-subheader-Reis", children: [text("Reis")] },
        { id: "editable-selling-unit-list-Reis", children: [tile("s1", text("**Basmati**"), text(">"), text("Picnic"), text("1.99"), text("2.49"), text("500 g"), text("Vegan"))] },
        { id: "editable-selling-unit-list-Andere wählten auch", children: [tile("s2", text("Orzo"), text("400 g"), text("Nicht mehr lieferbar"))] },
      ],
    };

    const editor = extractFusionIngredientEditor("c1", fusion as never);

    expect(editor).toMatchObject({ neededText: "125 g nach dem Originalrezept", selected: { s1: 1 } });
    expect(editor.groups.map((g) => [g.type, g.title])).toEqual([
      ["OWN", "Reis"],
      ["SUGGESTED", "Andere wählten auch"],
    ]);
    expect(editor.groups[0].options).toEqual([
      {
        sellingUnitId: "s1",
        name: "Basmati",
        brand: "Picnic",
        imageId: "image-s1",
        price: 199,
        originalPrice: 249,
        priceRanges: null,
        promotionLabel: null,
        unitQuantity: "500 g",
        tags: ["Vegan"],
        isAvailable: true,
        unavailableReason: null,
      },
    ]);
    expect(editor.groups[1].options[0]).toMatchObject({ name: "Orzo", price: null, isAvailable: false, unavailableReason: "Nicht mehr lieferbar", tags: [] });
  });
});
