/** Made-up parts of RSC pages in the structure Picnic streams them, for tests. */
import type { RscNode, RscPageContent } from "./types";

/** A component of the tree; its id is the component's name. */
export const rscNode = (component: string, props: Record<string, unknown> = {}, children: RscNode[] = []): RscNode => ({
  id: component,
  component,
  modulePath: `./${component}.tsx`,
  props,
  children,
});

/** A collector that streams CMF effects (`RESOLVED` or `FAILED` entries). */
export const cmfCollector = (...effects: unknown[]): RscNode => rscNode("streaming-data-collector", { data: effects, index: 0 });

/** A CMF effect the server resolved, at its place on the page. */
export const resolvedEffect = (componentIndex: number, component: unknown) => ({ type: "RESOLVED", componentIndex, rootIndex: 0, component });

/** A CMF page whose collectors stream the effects, the way the home page does. */
export function cmfContent(pageId: string, collectors: RscNode[]): RscPageContent {
  return {
    pageId,
    tokens: { YELLOW2: "#FFE16B" },
    nodes: [rscNode("page-route-provider", {}, [rscNode("streaming-data-collector", { eager: true }, collectors), rscNode("cmf-effect-chunk-list", { pageCtx: {} })])],
  };
}
