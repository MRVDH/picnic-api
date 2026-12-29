import { recordingClient } from "../request.fixtures";
import { CheckoutService } from "./service";
import HttpClient from "../../http-client";

const mockFetch = jest.fn();
global.fetch = mockFetch;

let checkout: CheckoutService;

beforeEach(() => {
  mockFetch.mockReset();
  checkout = new CheckoutService(new HttpClient({ authKey: "initial-auth-key" }));
});

describe("CheckoutService", () => {
  it("should send start checkout request with mts", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      body: {},
      text: () => Promise.resolve(JSON.stringify({ order_id: "order-1", total_price: 1000 })),
    });

    await checkout.startCheckout({ mts: 1234567890 });

    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining("/cart/checkout/start"),
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ mts: 1234567890, oos_article_ids: null }),
      }),
    );
  });

  it("should send the resolve key and the accepted out-of-stock articles in the request body", async () => {
    mockFetch.mockResolvedValueOnce({ ok: true, body: {}, text: () => Promise.resolve(JSON.stringify({ order_id: "order-1" })) });

    await checkout.startCheckout({ mts: 1, resolveKey: "age_verified", outOfStockArticleIds: ["s1"] });

    expect(JSON.parse(mockFetch.mock.calls[0][1].body)).toEqual({ mts: 1, oos_article_ids: ["s1"], resolve_key: "age_verified" });
  });

  it("should send the trimmed coupon code with the order id as transaction id", async () => {
    const order = { order_id: "order-1", total_price: 900, coupon_code: { code: "WELKOM", valid: true, savings: 100 } };
    mockFetch.mockResolvedValueOnce({ ok: true, body: {}, text: () => Promise.resolve(JSON.stringify(order)) });

    expect(await checkout.setCouponCode("order-1", " WELKOM ")).toEqual(order);

    expect(mockFetch.mock.calls[0][0]).toContain("/cart/checkout/set_coupon_code");
    expect(JSON.parse(mockFetch.mock.calls[0][1].body)).toEqual({ transaction_id: "order-1", coupon_code: "WELKOM" });
  });

  it("should send initiate payment request", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      body: {},
      text: () =>
        Promise.resolve(
          JSON.stringify({
            payment_id: "pay-1",
            transaction_id: "tx-1",
            action: { type: "redirect", redirect_url: "https://bank.example/pay" },
          }),
        ),
    });

    await checkout.initiatePayment("order-1", "https://example.com/return");

    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining("/cart/checkout/initiate_payment"),
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          order_id: "order-1",
          app_return_url: "https://example.com/return",
        }),
      }),
    );
  });

  it("should throw CheckoutIssueError for cart issues", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      statusText: "Bad Request",
      text: () =>
        Promise.resolve(
          JSON.stringify({
            code: "CART_HAS_ISSUES",
            details: {
              type: "LEGACY_ALCOHOL_AGE_VERIFICATION_REQUIRED",
              localized_title: "18+",
              localized_message: "Confirm age",
              resolve_key: "age_verified",
              blocking: false,
            },
          }),
        ),
    });

    await expect(checkout.startCheckout({ mts: 1 })).rejects.toMatchObject({
      name: "CheckoutIssueError",
      resolveKey: "age_verified",
    });
  });
});

describe("CheckoutService - continuing a checkout", () => {
  it("fetches the current checkout and completes a payment", async () => {
    const { http, sent } = recordingClient({});
    const service = new CheckoutService(http);
    await service.getCurrentCheckout("order-1");
    await service.completePayment({ orderId: "order-1", paymentId: "pay-1", queryString: "status=ok" });

    expect(sent[0]).toMatchObject({ method: "POST", path: "/cart/checkout/current", body: { transaction_id: "order-1" } });
    expect(sent[1]).toMatchObject({ method: "POST", path: "/cart/checkout/complete-payment", body: { order_id: "order-1", payment_id: "pay-1", query_string: "status=ok" } });
  });
});
