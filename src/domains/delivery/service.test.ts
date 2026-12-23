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
