/**
 * Readers for CMF pages: pages of Picnic's content engine (`pages/cmf-page` in their page platform),
 * such as the home page, the promotions page and the theme pages. Picnic serves them as RSC, but
 * their content is data, not components: the server picks the sections ("effects") per customer and
 * streams them in the `data` props of `streaming-data-collector` components, and one client
 * component, `cmf-effect-chunk-list`, renders them by their `effect_template_name`.
 */

import { RawRecord, asNumber, asRecords, asString, isRecord } from "../raw";
import { findRscNode } from "./rsc";
import type { RscNode, RscPageContent } from "./types";

/** The component that holds streamed effects in its `data` prop. */
const STREAMING_DATA_COLLECTOR = "streaming-data-collector";
/** The client component that renders the effects of a CMF page. */
const CMF_EFFECT_LIST = "cmf-effect-chunk-list";

/** Whether the content is a CMF page: one that renders its effects with `cmf-effect-chunk-list`. */
export const isCmfPage = (content: RscPageContent): boolean => findRscNode(content.nodes, CMF_EFFECT_LIST) !== null;

/** An effect of a CMF page and the tab it is in, or `null` when it is outside tabs. */
export type CmfEffect = { component: RawRecord; tabId: string | null };

/** The tabs of a tab container effect (`LAYOUT_TAB_CONTAINER`); empty for other effects. */
export const tabsOf = (component: RawRecord): RawRecord[] => (component.effect_template_name === "LAYOUT_TAB_CONTAINER" ? asRecords(component.tabs) : []);

/**
 * Returns the effects of a CMF page in page order. An entry of a `data` prop is one of:
 * - `{ type: "RESOLVED", componentIndex, component }`: an effect;
 * - `{ type: "TAB_ITEM_RESOLVED", componentIndex, tabIndex, itemIndex, component }`: an effect in a
 *   tab of the tab container at `componentIndex`. Tabs stream mixed, so the indexes give the order.
 * Others, such as `FAILED` and `TAB_EMPTY`, and entries without a component are left out, as the app
 * leaves them out.
 */
export function collectCmfEffects(content: RscPageContent): CmfEffect[] {
  const entries: { position: number[]; tabIndex: number | null; component: RawRecord }[] = [];
  const visit = (nodes: RscNode[]): void => {
    for (const node of nodes) {
      if (node.component === STREAMING_DATA_COLLECTOR) {
        for (const entry of asRecords(node.props.data)) {
          const isTabItem = entry.type === "TAB_ITEM_RESOLVED";
          if ((entry.type !== "RESOLVED" && !isTabItem) || !isRecord(entry.component)) continue;
          const index = asNumber(entry.componentIndex) ?? entries.length;
          const tabIndex = isTabItem ? (asNumber(entry.tabIndex) ?? 0) : null;
          // The container itself comes before the effects in its tabs.
          entries.push({ position: [index, tabIndex ?? -1, asNumber(entry.itemIndex) ?? 0], tabIndex, component: entry.component });
        }
      }
      visit(node.children);
    }
  };
  visit(content.nodes);
  entries.sort((a, b) => a.position[0] - b.position[0] || a.position[1] - b.position[1] || a.position[2] - b.position[2]);

  let tabs: RawRecord[] = [];
  return entries.map(({ tabIndex, component }) => {
    if (tabIndex === null) tabs = tabsOf(component);
    return { component, tabId: tabIndex === null ? null : asString(tabs[tabIndex]?.id) };
  });
}
