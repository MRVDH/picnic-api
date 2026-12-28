import type HttpClient from "../../http-client";
import {
  ConsentDeclaration,
  FindConsentsInput,
  RawConsentRequest,
  RawConsentSetting,
  ConsentTopic,
  ConsentTopicsStrategy,
  SetConsentSettingsInput,
  RawSetConsentSettingsResult,
  SetConsentsWithTokenInput,
  SetGeneralConsentsInput,
} from "./types";

export class ConsentService {
  constructor(private http: HttpClient) {}

  /**
   * Returns the consent settings.
   */
  getConsentSettings(): Promise<RawConsentSetting[]> {
    return this.http.sendRequest<null, RawConsentSetting[]>("GET", `/consents/settings-page`);
  }

  /**
   * Returns the general consent settings.
   */
  getGeneralConsentSettings(): Promise<RawConsentSetting[]> {
    return this.http.sendRequest<null, RawConsentSetting[]>("GET", `/consents/general/settings-page`);
  }

  /**
   * Sets one or multiple consent options.
   * @param {SetConsentSettingsInput} consentSettingsInput An object containing consent declarations.
   */
  setConsentSettings(consentSettingsInput: SetConsentSettingsInput): Promise<RawSetConsentSettingsResult> {
    return this.http.sendRequest<SetConsentSettingsInput, RawSetConsentSettingsResult>("PUT", `/consents`, consentSettingsInput);
  }

  /**
   * Returns the list of consent requests, filtered by topic keys and strategy.
   * @param {ConsentTopic[]} consentTopics List of consent topic keys to filter by.
   * @param {ConsentTopicsStrategy} strategy Strategy to apply when fetching consents ("WIDE" or "NARROW").
   */
  getConsents(consentTopics: ConsentTopic[], strategy: ConsentTopicsStrategy): Promise<RawConsentRequest[]> {
    const params = new URLSearchParams();
    consentTopics.forEach((t) => params.append("consent_topics", t));
    params.set("strategy", strategy);
    return this.http.sendRequest<null, RawConsentRequest[]>("GET", `/consents?${params.toString()}`);
  }

  /**
   * Returns the general consent request.
   */
  getGeneralConsents(): Promise<RawConsentRequest> {
    return this.http.sendRequest<null, RawConsentRequest>("GET", `/consents/general`);
  }

  /**
   * Updates the general consent declarations.
   * @param {SetGeneralConsentsInput} declarations The consent declarations to apply.
   */
  setGeneralConsents(declarations: SetGeneralConsentsInput): Promise<void> {
    return this.http.sendRequest<SetGeneralConsentsInput, void>("PUT", `/consents/general`, declarations);
  }

  /**
   * Returns consent requests without a login, for a user who opened an opt-in link from an email.
   * @param {string} optInToken The token in the link.
   * @param {ConsentTopic[]} consentTopics List of consent topic keys to filter by.
   * @param {ConsentTopicsStrategy} strategy Strategy to apply when fetching consents ("WIDE" or "NARROW").
   */
  findConsentsWithToken(optInToken: string, consentTopics: ConsentTopic[], strategy: ConsentTopicsStrategy): Promise<RawConsentRequest[]> {
    const publicUrl = this.http.url.replace("/api/", "/public-api/");
    return this.http.sendRequest<FindConsentsInput, RawConsentRequest[]>(
      "POST",
      `${publicUrl}/consents/find`,
      { consent_topics: consentTopics, strategy, opt_in_token: optInToken },
      { authenticated: false, headers: { "picnic-country": this.http.countryCode } },
    );
  }

  /**
   * Answers the consent requests of {@link findConsentsWithToken} without a login.
   * @param {string} optInToken The token in the link.
   * @param {ConsentDeclaration[]} declarations The consent declarations to apply.
   */
  setConsentsWithToken(optInToken: string, declarations: ConsentDeclaration[]): Promise<RawSetConsentSettingsResult> {
    const publicUrl = this.http.url.replace("/api/", "/public-api/");
    return this.http.sendRequest<SetConsentsWithTokenInput, RawSetConsentSettingsResult>(
      "POST",
      `${publicUrl}/consents`,
      { consent_declarations: declarations, opt_in_token: optInToken },
      { authenticated: false, headers: { "picnic-country": this.http.countryCode } },
    );
  }
}
