import PicnicClient from "../..";

let client: PicnicClient;

beforeAll(() => {
  client = new PicnicClient({ authKey: process.env.PICNIC_AUTH_KEY });
});

describe("Delivery - getDelivery", () => {
  it("reads the orders and lines of the latest completed delivery", async () => {
    const [latest] = await client.delivery.getDeliverySummaries(["COMPLETED"]);
    if (!latest) return;

    const details = await client.delivery.getDelivery(latest.id);
    expect(details.id).toBe(latest.id);
    expect(details.orders.length).toBeGreaterThan(0);
    expect(details.totalCount).toBe(details.orders.flatMap((order) => order.items).reduce((sum, item) => sum + item.quantity, 0));
    for (const item of details.orders.flatMap((order) => order.items)) expect(item.productId).toMatch(/^s\d+$/);
  });
});

/** The tracking of a delivery, or null when Picnic has no route for it. */
async function findTracking(deliveryId: string): Promise<PicnicClient.Types.delivery.DeliveryTracking | null> {
  try {
    return await client.delivery.getDeliveryTracking(deliveryId);
  } catch (error) {
    if (error instanceof PicnicClient.PicnicApiError && error.status === 404) return null;
    throw error;
  }
}

describe("Delivery - getDeliveryTracking", () => {
  it("reads the position and the route, and reuses a known route of the same version", async () => {
    const [latest] = await client.delivery.getDeliverySummaries(["CURRENT", "COMPLETED"]);
    if (!latest) return;

    // Picnic only has a route around the time of the delivery, so most of the time there is none to read.
    const tracking = await findTracking(latest.id);
    if (tracking) {
      expect(tracking.routeVersion).toBe(tracking.route.version);
      expect(tracking.route.points.length).toBeGreaterThan(0);
    }

    const { routeVersion } = tracking ?? (await client.delivery.getDeliveryPosition(latest.id));
    const knownRoute = tracking?.route ?? { version: routeVersion, points: [], driverName: null, driverPhotoUrl: null, vehicleName: null, vehicleImageDataUrl: null, destination: null };
    const again = await client.delivery.getDeliveryTracking(latest.id, knownRoute);
    expect(again.routeVersion).toBe(routeVersion);
    expect(again.route).toBe(knownRoute);
  });
});

describe("Payment - getWalletTransaction", () => {
  it("reads the latest payment", async () => {
    const [latest] = await client.payment.getWalletTransactions(1);
    if (!latest) return;

    const payment = await client.payment.getWalletTransaction(latest.id);
    expect(payment.id).toBe(latest.id);
    expect(payment.amount).toBe(latest.amount_in_cents);
  });
});
