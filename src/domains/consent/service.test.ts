import { recordingClient } from "../request.fixtures";
import { ConsentService } from "./service";

describe("ConsentService with an opt-in token", () => {
  it("finds consents on the public API, with the country and without the auth key", async () => {
    const { http, sent } = recordingClient([]);
    await new ConsentService(http).findConsentsWithToken("token", ["MISC_COMMERCIAL_ADS"], "NARROW");

    expect(sent[0]).toMatchObject({ method: "POST", path: "/public-api/15/consents/find", body: { consent_topics: ["MISC_COMMERCIAL_ADS"], strategy: "NARROW", opt_in_token: "token" } });
    expect(sent[0].headers.get("picnic-country")).toBe("NL");
    expect(sent[0].headers.has("x-picnic-auth")).toBe(false);
  });

  it("answers consents on the public API", async () => {
    const { http, sent } = recordingClient();
    const declaration = { consent_request_text_id: "t1", consent_request_locale: "nl_NL", agreement: true };
    await new ConsentService(http).setConsentsWithToken("token", [declaration]);

    expect(sent[0]).toMatchObject({ method: "POST", path: "/public-api/15/consents", body: { consent_declarations: [declaration], opt_in_token: "token" } });
  });
});
