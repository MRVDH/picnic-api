import crypto from "crypto";
import type HttpClient from "../../http-client";
import type { RequestOptions } from "../../http-client";
import {
  ChangeEmailInput,
  ChangeEmailOptions,
  GeneratePhoneNumberResetInput,
  LoginInput,
  LoginResult,
  RawLoginResponse,
  ResetPasswordInput,
  Verify2FAResult,
  Verify2FACodeInput,
  Generate2FACodeInput,
  GeneratePhoneVerificationInput,
  VerifyPhoneNumberInput,
  VerifyPhoneNumberResetInput,
  VerifyPhoneNumberResetOptions,
} from "./types";

/** The hash of a password that Picnic expects as `secret`. */
function hashPassword(password: string): string {
  return crypto.createHash("md5").update(password, "utf8").digest("hex");
}

export class AuthService {
  constructor(private http: HttpClient) {}

  /**
   * Logs the user into Picnic to be able to send requests.
   * @param {string} username The username of the Picnic account.
   * @param {string} password The password of the Picnic account.
   */
  async login(username: string, password: string): Promise<LoginResult> {
    const secret = hashPassword(password);
    const { data, headers } = await this.http.sendRequestWithHeaders<LoginInput, RawLoginResponse>("POST", `/user/login`, { key: username, secret, client_id: 30100 }, { authenticated: false });
    const authKey = headers.get("x-picnic-auth");

    if (!authKey) {
      throw new Error("Login failed: No auth key received.");
    }

    this.http.authKey = authKey;

    return {
      authKey,
      userId: data.user_id,
      secondFactorAuthenticationRequired: data.second_factor_authentication_required,
      showSecondFactorAuthenticationIntro: data.show_second_factor_authentication_intro,
    };
  }

  /**
   * Generates a 2FA code for the user to verify.
   * @param {string} channel The channel to send the code to. 'SMS' is the only known format at the moment.
   */
  generate2FACode(channel: string) {
    return this.http.sendRequest<Generate2FACodeInput, null>("POST", `/user/2fa/generate`, { channel }, { includePicnicHeaders: true });
  }

  /**
   * Verifies the 2FA code and captures the updated auth key from the response.
   * The Picnic API returns a new auth key in the `x-picnic-auth` header after
   * successful 2FA verification (HTTP 204, empty body).
   * @param {string} code The 2FA code to verify.
   */
  async verify2FACode(code: string): Promise<Verify2FAResult> {
    const { headers } = await this.http.sendRequestWithHeaders<Verify2FACodeInput, null>("POST", `/user/2fa/verify`, { otp: code }, { includePicnicHeaders: true });
    const authKey = headers.get("x-picnic-auth");
    if (!authKey) {
      throw new Error("2FA verification failed: No auth key received.");
    }

    this.http.authKey = authKey;

    return { authKey };
  }

  /**
   * Logs the current user out, invalidating the auth key.
   */
  logout() {
    return this.http.sendRequest<null, null>("POST", `/user/logout`);
  }

  /**
   * Generates a phone verification code sent to the user's phone number.
   * @param {string} phoneNumber The phone number to send the verification code to.
   */
  generatePhoneVerificationCode(phoneNumber: string) {
    return this.http.sendRequest<GeneratePhoneVerificationInput, null>("POST", `/user/phone_verification/generate`, { phone_number: phoneNumber });
  }

  /**
   * Verifies a phone number using the code sent to the user.
   * @param {string} phoneNumber The phone number being verified.
   * @param {string} code The verification code received by the user.
   */
  verifyPhoneNumber(phoneNumber: string, code: string) {
    return this.http.sendRequest<VerifyPhoneNumberInput, null>("POST", `/user/phone_verification/verify`, { otp: code, phone_number: phoneNumber });
  }

  /**
   * Sends the user an email with a link to choose a new password.
   * @param {string} email The email address of the account.
   */
  requestPasswordReset(email: string): Promise<void> {
    return this.http.sendRequest<{ email: string }, void>("POST", `/user/forgot_password`, { email }, { includePicnicHeaders: true, authenticated: false, headers: { "picnic-email": email } });
  }

  /**
   * Sets a new password with the token of the link that {@link requestPasswordReset} sent.
   * @param {string} token The token in the link.
   * @param {string} newPassword The new password.
   */
  resetPassword(token: string, newPassword: string): Promise<void> {
    return this.http.sendRequest<ResetPasswordInput, void>("POST", `/user/forgot_password/update`, { new_secret: hashPassword(newPassword), token }, this.publicOptions());
  }

  /**
   * Changes the account's email address, which is also the username.
   * @param {ChangeEmailOptions} options The current and new address and the account's password.
   */
  changeEmail({ email, newEmail, password }: ChangeEmailOptions): Promise<void> {
    const body: ChangeEmailInput = { email, new_email: newEmail, secret: hashPassword(password) };
    return this.http.sendRequest<ChangeEmailInput, void>("PUT", `/user/email`, body, { includePicnicHeaders: true });
  }

  /**
   * Asks to change the account's phone number. The token for the next steps,
   * {@link generatePhoneNumberResetCode} and {@link verifyPhoneNumberReset}, comes to the user in a link.
   */
  requestPhoneNumberReset(): Promise<void> {
    return this.http.sendRequest<null, void>("POST", `/user/reset-phone-number`, null, { includePicnicHeaders: true });
  }

  /**
   * Sends a code to the new phone number.
   * @param {string} token The token in the link.
   * @param {string} phoneNumber The new phone number.
   */
  generatePhoneNumberResetCode(token: string, phoneNumber: string): Promise<void> {
    const { clientId, clientVersion } = this.client();
    const body: GeneratePhoneNumberResetInput = { phone_number: phoneNumber, token, client_id: clientId, client_version: clientVersion };
    return this.http.sendRequest<GeneratePhoneNumberResetInput, void>("POST", `/user/reset-phone-number/generate`, body, this.publicOptions());
  }

  /**
   * Confirms the new phone number with the code sent to it.
   * @param {VerifyPhoneNumberResetOptions} options The token in the link, the new phone number and the code.
   */
  verifyPhoneNumberReset({ token, phoneNumber, code }: VerifyPhoneNumberResetOptions): Promise<void> {
    const { clientId, clientVersion } = this.client();
    const body: VerifyPhoneNumberResetInput = {
      client_id: clientId,
      client_version: clientVersion,
      device_id: this.http.deviceId,
      device_name: "notAvailable",
      otp: code,
      phone_number: phoneNumber,
      token,
    };
    return this.http.sendRequest<VerifyPhoneNumberResetInput, void>("POST", `/user/reset-phone-number/verify`, body, this.publicOptions());
  }

  /** Options for the steps a user opens from a link, where the token replaces the login. */
  private publicOptions(): RequestOptions {
    return { includePicnicHeaders: true, authenticated: false, headers: { "picnic-country": this.http.countryCode } };
  }

  /** The client id and version in the agent, e.g. 30100 and "1.255.0" in `30100;1.255.0-15640;`. */
  private client(): { clientId: number; clientVersion: string } {
    const [clientId, version = ""] = this.http.agent.split(";");
    return { clientId: Number(clientId), clientVersion: version.split("-")[0] };
  }
}
