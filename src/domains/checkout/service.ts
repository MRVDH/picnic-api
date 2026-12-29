import type HttpClient from "../../http-client";
import type {
  CancelCheckoutInput,
  RawCheckoutConfirmation,
  CheckoutStartInput,
  CompletePaymentInput,
  CompletePaymentOptions,
  CurrentCheckoutInput,
  RawCheckoutStartResult,
  RawCheckoutStatus,
  InitiatePaymentInput,
  RawInitiatePaymentResult,
  RawOrderStatus,
  SetCouponCodeInput,
  StartCheckoutOptions,
} from "./types";

/** Checking out the cart: starting the checkout, paying, and confirming the order. */
export class CheckoutService {
  constructor(private http: HttpClient) {}

  /**
   * Starts the checkout of the current cart and returns the order to pay for.
   * @param {StartCheckoutOptions} options The cart's `mts`, and what the user resolved or accepted.
   * @throws {CheckoutIssueError} When the cart has issues to resolve first, e.g. an age check for alcohol.
   */
  startCheckout(options: StartCheckoutOptions): Promise<RawCheckoutStartResult> {
    return this.http.sendRequest<CheckoutStartInput, RawCheckoutStartResult>(
      "POST",
      `/cart/checkout/start`,
      {
        mts: options.mts,
        oos_article_ids: options.outOfStockArticleIds ?? null,
        ...(options.resolveKey ? { resolve_key: options.resolveKey } : {}),
      },
      { includePicnicHeaders: true },
    );
  }

  /**
   * Sets a coupon code ("kortingscode") on an order whose checkout has started and returns the order
   * with its new total. Call it between {@link startCheckout} and {@link initiatePayment}, as the app
   * does. Check `coupon_code.valid` on the result: it says whether Picnic accepts the code.
   * @param {string} orderId The `order_id` that `startCheckout` returned.
   * @param {string} couponCode The code the user typed.
   */
  setCouponCode(orderId: string, couponCode: string): Promise<RawCheckoutStartResult> {
    const body: SetCouponCodeInput = { transaction_id: orderId, coupon_code: couponCode.trim() };
    return this.http.sendRequest<SetCouponCodeInput, RawCheckoutStartResult>("POST", `/cart/checkout/set_coupon_code`, body, { includePicnicHeaders: true });
  }

  /**
   * Initiates payment for a checkout order and returns a bank redirect URL.
   */
  initiatePayment(orderId: string, appReturnUrl: string): Promise<RawInitiatePaymentResult> {
    const body: InitiatePaymentInput = {
      order_id: orderId,
      app_return_url: appReturnUrl,
    };
    return this.http.sendRequest<InitiatePaymentInput, RawInitiatePaymentResult>("POST", `/cart/checkout/initiate_payment`, body, { includePicnicHeaders: true });
  }

  /**
   * Polls checkout payment status while a transaction is in progress.
   */
  getCheckoutStatus(transactionId: string): Promise<RawCheckoutStatus> {
    return this.http.sendRequest<void, RawCheckoutStatus>("GET", `/cart/checkout/${encodeURIComponent(transactionId)}/status`);
  }

  /**
   * Cancels an in-progress checkout transaction.
   */
  cancelCheckout(transactionId: string): Promise<void> {
    const body: CancelCheckoutInput = { transaction_id: transactionId };
    return this.http.sendRequest<CancelCheckoutInput, void>("POST", `/cart/checkout/cancel`, body, { includePicnicHeaders: true });
  }
  /**
   * Confirms and places an order identified by its order id.
   * @param {string} orderId The id of the order to confirm.
   */
  confirmOrder(orderId: string): Promise<RawCheckoutConfirmation> {
    return this.http.sendRequest<void, RawCheckoutConfirmation>("POST", `/cart/checkout/order/${encodeURIComponent(orderId)}/confirm`);
  }

  /**
   * Returns the status of an order (not delivery) by its id.
   * @param {string} orderId
   */
  getOrderStatus(orderId: string): Promise<RawOrderStatus> {
    return this.http.sendRequest<null, RawOrderStatus>("GET", `/cart/checkout/order/${encodeURIComponent(orderId)}/status`);
  }

  /**
   * Returns an order whose checkout is in progress, e.g. to show it again after the app was closed.
   * @param {string} orderId The `order_id` that `startCheckout` returned.
   */
  getCurrentCheckout(orderId: string): Promise<RawCheckoutStartResult> {
    return this.http.sendRequest<CurrentCheckoutInput, RawCheckoutStartResult>("POST", `/cart/checkout/current`, { transaction_id: orderId }, { includePicnicHeaders: true });
  }

  /**
   * Tells Picnic how a payment ended, with the query string the payment provider added to the
   * `app_return_url` of {@link initiatePayment}, and returns the order's status.
   * @param {CompletePaymentOptions} options The order, the payment and the query string.
   */
  completePayment({ orderId, paymentId, queryString }: CompletePaymentOptions): Promise<RawOrderStatus> {
    const body: CompletePaymentInput = { order_id: orderId, payment_id: paymentId, query_string: queryString };
    return this.http.sendRequest<CompletePaymentInput, RawOrderStatus>("POST", `/cart/checkout/complete-payment`, body, { includePicnicHeaders: true });
  }
}
