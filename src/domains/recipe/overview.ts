import type { RscPageContent } from "../../pages/types";
import { readCmfSections } from "../app/cmf-page";
import type { CmfBlock, CmfItem } from "../app/types";
import { categoryLink } from "./lists";
import type { RecipeCategoryLink, RecipeOverview } from "./types";

/** The items a block shows first and, for a block with tabs, the title of its selected (first) tab. */
function shownItems(block: CmfBlock): { pill: string | null; items: CmfItem[] } {
  if (block.type === "tabs") return { pill: block.tabs[0].title, items: shownItems(block.tabs[0].block).items };
  return { pill: null, items: "items" in block ? block.items : [] };
}

/**
 * Reads the cookbook home (`meals-page-root`) served as RSC. It is a CMF page: sections with rows
 * of recipes, most with filter pills (tabs), and the category tree, whose sections list links to
 * categories. Sections without either, such as banners, are left out.
 */
export function extractRscRecipeOverview(content: RscPageContent): RecipeOverview {
  const overview: RecipeOverview = { sections: [], categorySections: [] };
  for (const { section } of readCmfSections(content)) {
    const title = section.title?.text ?? "";
    for (const block of section.blocks) {
      const { pill, items } = shownItems(block);
      const recipes = items.flatMap((item) => (item.type === "recipe" ? [item.recipe] : []));
      if (recipes.length > 0) overview.sections.push({ title, pill, recipes });

      const categories = items.flatMap((item): RecipeCategoryLink[] => {
        const link = item.type === "link" && item.link.deeplink ? categoryLink(item.link.deeplink, item.link.title, item.link.imageId) : null;
        return link ? [link] : [];
      });
      if (categories.length > 0) overview.categorySections.push({ title, categories });
    }
  }
  return overview;
}
