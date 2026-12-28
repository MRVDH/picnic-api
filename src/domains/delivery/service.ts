import type HttpClient from "../../http-client";
import {
  ArticleImage,
  DeliveryIssue,
  RawArticleFeedbackClassifications,
  RawDeliveryFeedbackReport,
  RawTipConfig,
  SubmitTipInput,
  RawParcel,
  RawDelivery,
  Delivery,
  DeliveryPosition,
  DeliveryRoute,
  RawDeliveryPosition,
  RawDeliveryScenario,
  DeliverySummary,
  DeliveryTracking,
} from "./types";
import { DeliveryStatus } from "../cart/types";
import { extractDeliverySummaries } from "./summaries";
import { combineDeliveryTracking, extractDelivery, extractDeliveryPosition, extractDeliveryRoute } from "./delivery";

export class DeliveryService {
  constructor(private http: HttpClient) {}

  /**
   * Returns all past and current deliveries as summaries, newest first.
   * Totals are summed over each delivery's orders.
   * @param {DeliveryStatus[]} [filter=[]] An array of delivery statuses to filter on.
   */
  async getDeliverySummaries(filter: DeliveryStatus[] = []): Promise<DeliverySummary[]> {
    const raw = await this.http.sendRequest<DeliveryStatus[], unknown>("POST", `/deliveries/summary`, filter);
    return extractDeliverySummaries(raw);
  }

  /**
   * Returns a delivery as the app's order history shows it: its orders with their lines (read
   * like the cart's), the returned containers and the totals over all orders.
   * @param {string} deliveryId The id of the delivery to look up.
   */
  async getDelivery(deliveryId: string): Promise<Delivery> {
    return extractDelivery(await this.http.sendRequest<null, RawDelivery>("GET", `/deliveries/${encodeURIComponent(deliveryId)}`));
  }

  /**
   * Returns a delivery's position, which the app polls while the driver is on the way: the
   * arrival estimate, whether the delivery is in progress and the version of its route.
   * @param {string} deliveryId The id of the delivery to look up.
   */
  async getDeliveryPosition(deliveryId: string): Promise<DeliveryPosition> {
    return extractDeliveryPosition(await this.http.sendRequest<null, RawDeliveryPosition>("GET", `/deliveries/${encodeURIComponent(deliveryId)}/position`, null, { includePicnicHeaders: true }));
  }

  /**
   * Returns a delivery's route, driver, vehicle and destination.
   * @param {string} deliveryId The id of the delivery to look up.
   */
  async getDeliveryRoute(deliveryId: string): Promise<DeliveryRoute> {
    return extractDeliveryRoute(await this.http.sendRequest<null, RawDeliveryScenario>("GET", `/deliveries/${encodeURIComponent(deliveryId)}/scenario`, null, { includePicnicHeaders: true }));
  }

  /**
   * Returns where a delivery is: the position combined with the route. Poll again after
   * `queryInterval` while `inProgress`, passing the `route` of the previous result: the route is
   * only fetched again when the position reports another route version.
   * @param {string} deliveryId The id of the delivery to look up.
   * @param {DeliveryRoute} [knownRoute] The route from a previous call for this delivery.
   */
  async getDeliveryTracking(deliveryId: string, knownRoute?: DeliveryRoute): Promise<DeliveryTracking> {
    if (!knownRoute) {
      const [position, route] = await Promise.all([this.getDeliveryPosition(deliveryId), this.getDeliveryRoute(deliveryId)]);
      return combineDeliveryTracking(position, route);
    }
    const position = await this.getDeliveryPosition(deliveryId);
    const route = knownRoute.version === position.routeVersion ? knownRoute : await this.getDeliveryRoute(deliveryId);
    return combineDeliveryTracking(position, route);
  }

  /**
   * Cancels an order by delivery id.
   * @param {string} deliveryId
   */
  cancelDelivery(deliveryId: string): Promise<void> {
    return this.http.sendRequest<null, void>("POST", `/order/delivery/${encodeURIComponent(deliveryId)}/cancel`);
  }

  /**
   * Sets a rating for a delivery from 0 to 10. Returns 400 if the delivery already has a rating.
   * @param {string} deliveryId
   * @param {number} rating
   */
  setDeliveryRating(deliveryId: string, rating: number): Promise<void> {
    return this.http.sendRequest<{ rating: number }, void>("POST", `/deliveries/${encodeURIComponent(deliveryId)}/rating`, { rating });
  }

  /**
   * (Re)sends the invoice email for a delivery.
   * @param {string} deliveryId
   */
  sendDeliveryInvoiceEmail(deliveryId: string): Promise<void> {
    return this.http.sendRequest<null, void>("POST", `/deliveries/${encodeURIComponent(deliveryId)}/resend_invoice_email`);
  }

  /**
   * Returns parcels (externally shipped packages tracked via a carrier).
   */
  getParcels(): Promise<RawParcel[]> {
    return this.http.sendRequest<null, RawParcel[]>("GET", `/parcels`, null, { includePicnicHeaders: true });
  }

  /**
   * Adds a parcel from another shop to the user's parcels.
   * @param {string} barcode The barcode on the parcel or its label.
   * @param {string} handlerId The id of the carrier.
   */
  registerParcel(barcode: string, handlerId: string): Promise<unknown> {
    return this.http.sendRequest<{ barcode: string; handler_id: string }, unknown>("POST", `/parcels/register`, { barcode, handler_id: handlerId }, { includePicnicHeaders: true });
  }

  /**
   * Returns the problems a user can report for an article, e.g. "DAMAGED".
   * @param {string} articleId The id of the article in the delivery, e.g. "s1001524".
   */
  getArticleFeedbackClassifications(articleId: string): Promise<RawArticleFeedbackClassifications> {
    return this.http.sendRequest<null, RawArticleFeedbackClassifications>("GET", `/article-feedback-classifications/article/${encodeURIComponent(articleId)}`, null, { includePicnicHeaders: true });
  }

  /**
   * Returns what Picnic offers for a problem with a delivery, such as a refund. This only looks up
   * the options: report the problem with {@link reportDeliveryIssue}.
   * @param {string} deliveryId The id of the delivery.
   * @param {DeliveryIssue} issue The problem.
   */
  getIssueResolutionOptions(deliveryId: string, issue: DeliveryIssue): Promise<unknown[]> {
    const { articles, text, desired_resolution } = issue;
    return this.http.sendRequest<DeliveryIssue, unknown[]>(
      "POST",
      `/deliveries/${encodeURIComponent(deliveryId)}/issue-resolution-options`,
      { text, desired_resolution, articles },
      { includePicnicHeaders: true },
    );
  }

  /**
   * Reports a problem with a delivery. Picnic acts on it, e.g. with a refund when that is the
   * `desired_resolution`.
   * @param {string} deliveryId The id of the delivery.
   * @param {DeliveryIssue} issue The problem.
   */
  reportDeliveryIssue(deliveryId: string, issue: DeliveryIssue): Promise<RawDeliveryFeedbackReport> {
    return this.http.sendRequest<DeliveryIssue, RawDeliveryFeedbackReport>("POST", `/deliveries/${encodeURIComponent(deliveryId)}/feedback`, issue, { includePicnicHeaders: true });
  }

  /**
   * Adds photos of an article to a reported problem.
   * @param {string} deliveryId The id of the delivery.
   * @param {string} reportId The `report_id` that {@link reportDeliveryIssue} returned.
   * @param {string} articleId The id of the article in the photos.
   * @param {ArticleImage[]} images The photos.
   */
  uploadDeliveryIssueImages(deliveryId: string, reportId: string, articleId: string, images: ArticleImage[]): Promise<void> {
    const body = new FormData();
    for (const { data, filename } of images) body.append("images", data, filename);
    const path = `/deliveries/${encodeURIComponent(deliveryId)}/feedback/${encodeURIComponent(reportId)}/article/${encodeURIComponent(articleId)}/images`;
    return this.http.sendRequest<FormData, void>("PUT", path, body, { includePicnicHeaders: true });
  }

  /**
   * Returns the driver of a delivery and whether and how much the user can tip.
   * @param {string} deliveryId The id of the delivery.
   */
  getTipConfig(deliveryId: string): Promise<RawTipConfig> {
    return this.http.sendRequest<null, RawTipConfig>("GET", `/tips/delivery/${encodeURIComponent(deliveryId)}/config`, null, { includePicnicHeaders: true });
  }

  /**
   * Creates a tip for the driver of a delivery. The tip is only paid after the user pays it:
   * {@link getTipCheckout} has the details of that payment.
   * @param {string} deliveryId The id of the delivery.
   * @param {number} amount The amount, in the unit of `tip_amounts` in {@link getTipConfig}.
   * @param {string} [comment] A message for the driver.
   */
  submitTip(deliveryId: string, amount: number, comment?: string): Promise<unknown> {
    return this.http.sendRequest<SubmitTipInput, unknown>("POST", `/tips`, { delivery_id: deliveryId, value: amount, comment }, { includePicnicHeaders: true });
  }

  /**
   * Returns the payment details of a tip that {@link submitTip} created.
   * @param {string} tipId The id of the tip.
   */
  getTipCheckout(tipId: string): Promise<unknown> {
    return this.http.sendRequest<null, unknown>("GET", `/tips/${encodeURIComponent(tipId)}/payment/checkout`, null, { includePicnicHeaders: true });
  }
}
