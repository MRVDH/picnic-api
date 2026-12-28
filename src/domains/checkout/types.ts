import type { DepositBreakdown, RawDeliverySlot } from "../cart/types";

export type RawOrderStatus = {
  checkout_status: "FINISHED" | string;
};

export type RawCheckoutConfirmation = {
  order_id: string;
  delivery_slot: RawDeliverySlot;
  analytics: Record<string, unknown> | null;
};

/** Options for {@link CheckoutService.startCheckout}. */
export type StartCheckoutOptions = {
  /** The cart's modification timestamp (`Cart.mts`); checkout fails when the cart changed since. */
  mts: number;
  /** The `resolveKey` of a `CheckoutIssueError` the user resolved, e.g. after confirming their age. */
  resolveKey?: string;
  /** Ids of out-of-stock articles the user accepted to leave out. */
  outOfStockArticleIds?: string[];
};

/** The body of `POST /cart/checkout/start`. */
export type CheckoutStartInput = {
  mts: number;
  oos_article_ids: string[] | null;
  resolve_key?: string;
};

export type RawCheckoutStartResult = {
  order_id: string;
  total_price: number;
  total_count: number;
  total_deposit: number;
  total_savings: number;
  transaction_expiry: string;
  delivery_slots: RawDeliverySlot[];
  deposit_breakdown: DepositBreakdown[];
  /** The coupon code on the order, once one is set (see {@link CheckoutService.setCouponCode}). */
  coupon_code?: RawCheckoutCoupon | null;
  address?: {
    street?: string;
    city?: string;
    postcode?: string;
    house_number?: number;
  };
};

/** A coupon code on an order. */
export type RawCheckoutCoupon = {
  code: string;
  /** Whether Picnic accepts the code; the app shows the code and its savings only when it does. */
  valid: boolean;
  /** What the code takes off, in cents. */
  savings?: number;
};

/** The body of `POST /cart/checkout/set_coupon_code`. The app sends the order id as `transaction_id`. */
export type SetCouponCodeInput = {
  transaction_id: string;
  coupon_code: string;
};

export type InitiatePaymentInput = {
  order_id: string;
  app_return_url: string;
};

export type PaymentAction = {
  type: string;
  redirect_url: string;
};

export type RawInitiatePaymentResult = {
  payment_id: string;
  transaction_id: string;
  issuer_authentication_url?: string;
  action: PaymentAction;
};

export type RawCheckoutStatus = {
  checkout_status: "FINISHED" | string;
};

export type CancelCheckoutInput = {
  transaction_id: string;
};

/** The body of `POST /cart/checkout/current`. The app sends the order id as `transaction_id`. */
export type CurrentCheckoutInput = {
  transaction_id: string;
};

/** Options for {@link CheckoutService.completePayment}. */
export type CompletePaymentOptions = {
  orderId: string;
  /** The `payment_id` that `initiatePayment` returned. */
  paymentId: string;
  /** The query string of the URL the payment provider returned to, without the `?`. */
  queryString: string;
};

/** The body of `POST /cart/checkout/complete-payment`. */
export type CompletePaymentInput = {
  order_id: string;
  payment_id: string;
  query_string: string;
};
