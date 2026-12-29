import { recordingClient } from "../request.fixtures";
import { AuthService } from "./service";
import HttpClient from "../../http-client";

const mockFetch = jest.fn();
global.fetch = mockFetch;

let http: HttpClient;
let auth: AuthService;

beforeEach(() => {
  mockFetch.mockReset();
  http = new HttpClient({ authKey: "initial-auth-key" });
  auth = new AuthService(http);
});

describe("AuthService - verify2FACode", () => {
  it("should capture the new auth key from response headers", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      body: null,
      headers: new Headers({ "x-picnic-auth": "new-2fa-auth-key" }),
      text: () => Promise.resolve(""),
    });

    const result = await auth.verify2FACode("123456");

    expect(result.authKey).toBe("new-2fa-auth-key");
    expect(http.authKey).toBe("new-2fa-auth-key");
  });

  it("should send the correct request with picnic headers", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      body: null,
      headers: new Headers({ "x-picnic-auth": "new-key" }),
      text: () => Promise.resolve(""),
    });

    await auth.verify2FACode("654321");

    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining("/user/2fa/verify"),
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ otp: "654321" }),
      }),
    );

    const callHeaders = mockFetch.mock.calls[0][1].headers;
    expect(callHeaders.get("x-picnic-auth")).toBe("initial-auth-key");
    expect(callHeaders.get("x-picnic-agent")).toBeTruthy();
    expect(callHeaders.get("x-picnic-did")).toBeTruthy();
  });

  it("should throw when no auth key is returned", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      body: null,
      headers: new Headers(),
      text: () => Promise.resolve(""),
    });

    await expect(auth.verify2FACode("123456")).rejects.toThrow("No auth key received");
  });

  it("should throw on non-ok response with error message", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 401,
      statusText: "Unauthorized",
      headers: new Headers(),
      text: () => Promise.resolve(JSON.stringify({ error: { message: "Invalid OTP" } })),
    });

    await expect(auth.verify2FACode("000000")).rejects.toThrow("Invalid OTP");
  });

  it("should throw on non-ok response without JSON body", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 500,
      statusText: "Internal Server Error",
      headers: new Headers(),
      text: () => Promise.resolve(""),
    });

    await expect(auth.verify2FACode("000000")).rejects.toThrow("500 Internal Server Error");
  });
});

describe("AuthService - account changes", () => {
  // The md5 hash of "secret", as in a login.
  const secret = "5ebe2294ecd0e0f08eab7690d2a6ee69";

  it("changes the email address with the hashed password", async () => {
    const { http, sent } = recordingClient();
    await new AuthService(http).changeEmail({ email: "old@example.com", newEmail: "new@example.com", password: "secret" });
    expect(sent[0]).toMatchObject({ method: "PUT", path: "/user/email", body: { email: "old@example.com", new_email: "new@example.com", secret } });
  });

  it("resets a password without the auth key", async () => {
    const { http, sent } = recordingClient();
    const auth = new AuthService(http);
    await auth.requestPasswordReset("user@example.com");
    await auth.resetPassword("token", "secret");

    expect(sent[0]).toMatchObject({ method: "POST", path: "/user/forgot_password", body: { email: "user@example.com" } });
    expect(sent[0].headers.get("picnic-email")).toBe("user@example.com");
    expect(sent[1]).toMatchObject({ method: "POST", path: "/user/forgot_password/update", body: { new_secret: secret, token: "token" } });
    expect(sent[1].headers.get("picnic-country")).toBe("NL");
    expect(sent.some(({ headers }) => headers.has("x-picnic-auth"))).toBe(false);
  });

  it("resets the phone number with the client from the agent", async () => {
    const { http, sent } = recordingClient();
    http.agent = "30100;1.2.3-456;";
    const auth = new AuthService(http);
    await auth.requestPhoneNumberReset();
    await auth.generatePhoneNumberResetCode("token", "+31600000000");
    await auth.verifyPhoneNumberReset({ token: "token", phoneNumber: "+31600000000", code: "123456" });

    const client = { client_id: 30100, client_version: "1.2.3", phone_number: "+31600000000", token: "token" };
    expect(sent.map(({ path }) => path)).toEqual(["/user/reset-phone-number", "/user/reset-phone-number/generate", "/user/reset-phone-number/verify"]);
    expect(sent[1].body).toEqual(client);
    expect(sent[2].body).toEqual({ ...client, otp: "123456", device_id: http.deviceId, device_name: "notAvailable" });
  });
});
