/**
 * Readers for CMF pages: pages of Picnic's content engine (`pages/cmf-page` in their page platform),
 * such as the home page, the promotions page and the theme pages. Picnic serves them as RSC, but
 * their content is data, not components: the server picks the sections ("effects") per customer and
 * streams them in the `data` props of `streaming-data-collector` components, and one client
 * component, `cmf-effect-chunk-list`, renders them by their `effect_template_name`.
 */

import { RawRecord, isRecord } from "../raw";
import { findRscNode } from "./rsc";
import type { RscNode, RscPageContent } from "./types";

/** The component that holds streamed effects in its `data` prop. */
const STREAMING_DATA_COLLECTOR = "streaming-data-collector";
/** The client component that renders the effects of a CMF page. */
const CMF_EFFECT_LIST = "cmf-effect-chunk-list";

/** Whether the content is a CMF page: one that renders its effects with `cmf-effect-chunk-list`. */
export const isCmfPage = (content: RscPageContent): boolean => findRscNode(content.nodes, CMF_EFFECT_LIST) !== null;

/**
 * Returns the effects of a CMF page in page order. Each entry of a `data` prop is
 * `{ type: "RESOLVED" | "FAILED", componentIndex, component }`; failed effects and resolved ones
 * without a component are left out, as the app leaves them out.
 */
export function collectCmfEffects(content: RscPageContent): RawRecord[] {
  const effects: { index: number; component: RawRecord }[] = [];
  const visit = (nodes: RscNode[]): void => {
    for (const node of nodes) {
      if (node.component === STREAMING_DATA_COLLECTOR && Array.isArray(node.props.data)) {
        for (const entry of node.props.data) {
          if (!isRecord(entry) || entry.type !== "RESOLVED" || !isRecord(entry.component)) continue;
          effects.push({ index: typeof entry.componentIndex === "number" ? entry.componentIndex : effects.length, component: entry.component });
        }
      }
      visit(node.children);
    }
  };
  visit(content.nodes);
  return effects.sort((a, b) => a.index - b.index).map(({ component }) => component);
}
