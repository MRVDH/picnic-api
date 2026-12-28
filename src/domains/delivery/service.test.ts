import { recordingClient, RequestCase } from "../request.fixtures";
import type { DeliveryIssue } from "./types";
import { DeliveryService } from "./service";
import HttpClient from "../../http-client";

const mockFetch = jest.fn();
global.fetch = mockFetch;

let delivery: DeliveryService;

/** Answers the position and the route of a delivery, both with the given version. */
function serveTracking(version: number) {
  mockFetch.mockImplementation((url: string) => {
    const body = url.endsWith("/position") ? { version, scenario_ts: 1000, eta: 5000, query_interval: 10000, scenario_in_progress: true } : { version, scenario: [{ lat: 52.1, lng: 4.1, ts: 1000 }] };
    return Promise.resolve({ ok: true, body: {}, text: () => Promise.resolve(JSON.stringify(body)) });
  });
}

const requestedPaths = () => mockFetch.mock.calls.map(([url]) => String(url).split("/deliveries/")[1]);

beforeEach(() => {
  mockFetch.mockReset();
  delivery = new DeliveryService(new HttpClient({ authKey: "initial-auth-key" }));
});

describe("DeliveryService - getDeliveryTracking", () => {
  it("fetches the position and the route", async () => {
    serveTracking(3);

    const tracking = await delivery.getDeliveryTracking("d1");

    expect(requestedPaths()).toEqual(["d1/position", "d1/scenario"]);
    expect(tracking).toMatchObject({ routeVersion: 3, currentPosition: { lat: 52.1, lng: 4.1 }, route: { version: 3 } });
  });

  it("reuses a known route of the same version", async () => {
    serveTracking(3);
    const { route } = await delivery.getDeliveryTracking("d1");
    mockFetch.mockClear();

    const tracking = await delivery.getDeliveryTracking("d1", route);

    expect(requestedPaths()).toEqual(["d1/position"]);
    expect(tracking.route).toBe(route);
  });

  it("fetches the route again when its version changed", async () => {
    serveTracking(3);
    const { route } = await delivery.getDeliveryTracking("d1");
    serveTracking(4);
    mockFetch.mockClear();

    const tracking = await delivery.getDeliveryTracking("d1", route);

    expect(requestedPaths()).toEqual(["d1/position", "d1/scenario"]);
    expect(tracking.route.version).toBe(4);
  });
});

const issue: DeliveryIssue = {
  articles: [{ article_id: "s1", quantity: 1, issue_type: "LOW_QUALITY", reason: "LOW_QUALITY", article_feedback_classification_ids: ["DAMAGED"], feedback_comment: null }],
  text: "Kapot",
  desired_resolution: "REPORT",
  reason: null,
};
const { reason: _reason, ...issueWithoutReason } = issue;

const cases: RequestCase<DeliveryService>[] = [
  ["registerParcel", (s) => s.registerParcel("3SXXX0000000", "DHL"), "POST", "/parcels/register", { barcode: "3SXXX0000000", handler_id: "DHL" }],
  ["getArticleFeedbackClassifications", (s) => s.getArticleFeedbackClassifications("s1"), "GET", "/article-feedback-classifications/article/s1", null],
  ["getIssueResolutionOptions", (s) => s.getIssueResolutionOptions("d1", issue), "POST", "/deliveries/d1/issue-resolution-options", issueWithoutReason],
  ["reportDeliveryIssue", (s) => s.reportDeliveryIssue("d1", issue), "POST", "/deliveries/d1/feedback", issue],
  ["getTipConfig", (s) => s.getTipConfig("d1"), "GET", "/tips/delivery/d1/config", null],
  ["submitTip", (s) => s.submitTip("d1", 200, "Bedankt"), "POST", "/tips", { delivery_id: "d1", value: 200, comment: "Bedankt" }],
  ["getTipCheckout", (s) => s.getTipCheckout("t1"), "GET", "/tips/t1/payment/checkout", null],
];

it.each(cases)("DeliveryService.%s sends the app's request", async (_name, call, method, path, body) => {
  const { http, sent } = recordingClient();
  await call(new DeliveryService(http));
  expect(sent).toEqual([expect.objectContaining({ method, path, body })]);
});

it("DeliveryService.uploadDeliveryIssueImages sends the photos as multipart, without a JSON content type", async () => {
  const { http, sent } = recordingClient();
  await new DeliveryService(http).uploadDeliveryIssueImages("d1", "r1", "s1", [{ data: new Blob(["x"], { type: "image/jpeg" }), filename: "foto.jpg" }]);

  expect(sent[0]).toMatchObject({ method: "PUT", path: "/deliveries/d1/feedback/r1/article/s1/images" });
  const image = (sent[0].body as FormData).get("images") as File;
  expect([image.name, image.type]).toEqual(["foto.jpg", "image/jpeg"]);
  expect(sent[0].headers.has("content-type")).toBe(false);
});

it.each(["/cart/checkout/tip/initiate_payment", "cart/checkout/tip/initiate_payment"])("initiateTipPayment posts Picnic's payment request to %s", async (uri) => {
  const { http, sent } = recordingClient({ checkout_status: "OPEN", initiate_payment_uri: uri, initiate_payment_request: { order_id: "o1" } });
  await new DeliveryService(http).initiateTipPayment("t1", "https://example.com/return");
  expect(sent[1]).toEqual(expect.objectContaining({ method: "POST", path: "/cart/checkout/tip/initiate_payment", body: { order_id: "o1", app_return_url: "https://example.com/return" } }));
});
