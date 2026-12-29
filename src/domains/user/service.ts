import type HttpClient from "../../http-client";
import type { PageClient } from "../../pages/page-client";
import { extractProfile } from "./profile";
import {
  AddressSpecificationInput,
  Avatar,
  RawAddressSpecification,
  RawAvatarOption,
  RawReminders,
  Reminder,
  SelectGiftInput,
  SetAvatarInput,
  RawUser,
  RawUserInfo,
  Profile,
  RawProfileMenu,
  UpdateCheckInput,
  RawUpdateCheckResult,
} from "./types";

export class UserService {
  constructor(
    private http: HttpClient,
    private pages: PageClient,
  ) {}

  /**
   * Gets the details of the current logged in user.
   */
  getUser(): Promise<RawUser> {
    return this.http.sendRequest<null, RawUser>("GET", `/user`);
  }

  /**
   * Gets information about the user such as toggled features.
   */
  getUserInfo(): Promise<RawUserInfo> {
    return this.http.sendRequest<null, RawUserInfo>("GET", `/user-info`);
  }

  /**
   * Gets information to display on the profile section.
   * This also includes MGM (member-get-member) referral details via `user.mgm`.
   */
  getProfileMenu(): Promise<RawProfileMenu> {
    return this.http.sendRequest<null, RawProfileMenu>("GET", `/profile-menu?fetch_mgm=true`, null, { includePicnicHeaders: true });
  }

  /**
   * Returns the profile tab the way the app shows it: the user, the preferred address and the
   * account menu, from the `profile-root` RSC page.
   */
  async getProfile(): Promise<Profile> {
    return extractProfile(await this.pages.getRscContent("profile-root"));
  }

  /**
   * Sends a product suggestion to Picnic, like the app's "suggest a product" form.
   * @param {string} suggestion The suggestion text.
   */
  submitSuggestion(suggestion: string): Promise<void> {
    return this.http.sendRequest<{ suggestion: string }, void>("POST", `/user/suggestion`, { suggestion });
  }

  /**
   * Registers a device's push notification token (a Firebase Cloud Messaging token), the way the
   * app does after it gets one, so Picnic can send notifications to that device.
   * @param {string} pushToken The Firebase Cloud Messaging token of the device.
   */
  registerPushToken(pushToken: string): Promise<void> {
    return this.http.sendRequest<{ push_destination: string; push_version: number }, void>("POST", `/user/device/register_push`, {
      push_destination: pushToken,
      push_version: 1,
    });
  }

  /**
   * Checks whether a newer version of the app is available. The endpoint requires
   * a body describing the client; the device and version fields are derived from
   * the client's configured `deviceId` and `agent` string.
   */
  checkForUpdates(): Promise<RawUpdateCheckResult> {
    const [clientId, versionBuild = ""] = this.http.agent.split(";");
    const [version = "", buildNumber = ""] = versionBuild.split("-");
    const body: UpdateCheckInput = {
      device_id: this.http.deviceId,
      device_name: "notAvailable",
      client_id: clientId,
      version,
      device_os: this.http.agent,
      build_number: buildNumber,
    };
    return this.http.sendRequest<UpdateCheckInput, RawUpdateCheckResult>("POST", `/update_check`, body, { includePicnicHeaders: true });
  }

  /**
   * Returns the user's avatar.
   */
  getAvatar(): Promise<Avatar> {
    return this.http.sendRequest<null, Avatar>("GET", `/profile-menu/avatar`, null, { includePicnicHeaders: true });
  }

  /**
   * Returns the avatars the user can choose from.
   */
  getAvatarOptions(): Promise<RawAvatarOption[]> {
    return this.http.sendRequest<null, RawAvatarOption[]>("GET", `/profile-menu/avatars`, null, { includePicnicHeaders: true });
  }

  /**
   * Sets one of Picnic's avatars as the user's avatar.
   * @param {string} imageId The `image_id`, from {@link getAvatarOptions}.
   */
  setAvatar(imageId: string): Promise<void> {
    return this.http.sendRequest<SetAvatarInput, void>("PUT", `/profile-menu/avatar`, { type: "STANDARD_SELECTED", image_id: imageId }, { includePicnicHeaders: true });
  }

  /**
   * Removes the user's avatar, which brings back the default one.
   */
  deleteAvatar(): Promise<void> {
    return this.http.sendRequest<null, void>("DELETE", `/profile-menu/avatar`, null, { includePicnicHeaders: true });
  }

  /**
   * Returns the weekly reminders to order. Picnic keeps them per device (the client's `deviceId`),
   * so this doesn't return the ones set on the user's phone. Without reminders, Picnic can answer with an empty
   * body, which gives an empty list here.
   */
  async getReminders(): Promise<RawReminders> {
    return (await this.http.sendRequest<null, RawReminders | undefined>("GET", `/reminders`, null, { includePicnicHeaders: true })) ?? { reminders: [] };
  }

  /**
   * Replaces the weekly reminders to order of this device (see {@link getReminders}). The app shows
   * the reminder itself, so Picnic only keeps the setting.
   * @param {Reminder[]} reminders The reminders; an empty list removes them.
   */
  setReminders(reminders: Reminder[]): Promise<void> {
    return this.http.sendRequest<Reminder[], void>("PUT", `/reminders`, reminders, { includePicnicHeaders: true });
  }

  /**
   * Returns the details that help the driver find an address, such as the floor and the intercom.
   * @param {string} addressId The `address.id` of {@link getUser}.
   */
  getAddressSpecifications(addressId: string): Promise<RawAddressSpecification[]> {
    return this.http.sendRequest<null, RawAddressSpecification[]>("GET", `/address-specifications/${encodeURIComponent(addressId)}`, null, { includePicnicHeaders: true });
  }

  /**
   * Returns the names of the address details the user can fill in.
   */
  getAddressSpecificationFields(): Promise<string[]> {
    return this.http.sendRequest<null, string[]>("GET", `/address-specifications/enabled-fields`, null, { includePicnicHeaders: true });
  }

  /**
   * Returns whether the app asks the user to fill in the details of an address.
   * @param {string} addressId The `address.id` of {@link getUser}.
   */
  getAddressSpecificationMetadata(addressId: string): Promise<{ show_prompt: boolean }> {
    return this.http.sendRequest<null, { show_prompt: boolean }>("GET", `/address-specifications/${encodeURIComponent(addressId)}/metadata`, null, { includePicnicHeaders: true });
  }

  /**
   * Saves the details of an address.
   * @param {AddressSpecificationInput} specification The address and its details.
   */
  setAddressSpecification(specification: AddressSpecificationInput): Promise<void> {
    return this.http.sendRequest<AddressSpecificationInput, void>("POST", `/address-specifications`, specification, { includePicnicHeaders: true });
  }

  /**
   * Returns a gift campaign the user is in.
   * @param {string} userCampaignId The id, from the deeplink or message that announces the gift.
   */
  getGiftCampaign(userCampaignId: string): Promise<unknown> {
    return this.http.sendRequest<null, unknown>("GET", `/user-gift-campaigns/${encodeURIComponent(userCampaignId)}`, null, { includePicnicHeaders: true });
  }

  /**
   * Chooses the gift of a campaign.
   * @param {string} userCampaignId The id of the campaign.
   * @param {string} articleId The id of the chosen gift.
   */
  selectGift(userCampaignId: string, articleId: string): Promise<void> {
    return this.answerGiftCampaign({ user_campaign_id: userCampaignId, selected_article_id: articleId, status: "ACCEPTED" });
  }

  /**
   * Turns down the gift of a campaign.
   * @param {string} userCampaignId The id of the campaign.
   */
  rejectGift(userCampaignId: string): Promise<void> {
    return this.answerGiftCampaign({ user_campaign_id: userCampaignId, status: "REJECTED" });
  }

  private answerGiftCampaign(body: SelectGiftInput): Promise<void> {
    return this.http.sendRequest<SelectGiftInput, void>("POST", `/user-gift-campaigns/selection`, body, { includePicnicHeaders: true });
  }
}
