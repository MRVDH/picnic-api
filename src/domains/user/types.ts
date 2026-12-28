export type BusinessDetails = {
  business_name?: string;
  business_registration_number?: string;
  sector?: string;
  employee_count?: number;
};

export type MgmDetails = {
  mgm_code: string;
  invitee_value: number;
  inviter_value: number;
  share_url: string;
  amount_earned: number;
};

export type Address = {
  id?: string;
  house_number: number;
  house_number_ext?: string;
  postcode: string;
  street: string;
  city: string;
};

export type Subscription = {
  list_id: string;
  subscribed: boolean;
  name: string;
};

export type HouseholdDetails = {
  adults: number;
  children: number;
  cats: number;
  dogs: number;
  author: string;
  last_edit_ts: number;
};

export type ConsentDecisions = {
  MISC_COMMERCIAL_ADS?: boolean;
  MISC_COMMERCIAL_EMAILS?: boolean;
  MISC_COMMERCIAL_MESSAGES?: boolean;
  MISC_READ_ADVERTISING_ID?: boolean;
  MISC_WHATS_APP_COMMUNICATION?: boolean;
  PERSONALIZED_PROMOTIONS?: boolean;
  PERSONALIZED_RANKING_CONSENT?: boolean;
  POST_MAIL?: boolean;
  PURCHASES_CATEGORY_CONSENT?: boolean;
  WEEKLY_COMMERCIAL_EMAILS?: boolean;
  [key: string]: boolean | undefined;
};

export type FeatureToggle = {
  name: string;
};

export type RawUser = {
  user_id: string;
  firstname: string;
  lastname: string;
  address: Address;
  phone: string;
  contact_email: string;
  feature_toggles: FeatureToggle[];
  push_subscriptions: Subscription[];
  subscriptions: Subscription[];
  customer_type: "CONSUMER" | "BUSINESS" | string;
  household_details: HouseholdDetails;
  business_details?: BusinessDetails;
  check_general_consent: boolean;
  placed_order: boolean;
  received_delivery: boolean;
  total_deliveries: number;
  completed_deliveries: number;
  consent_decisions: ConsentDecisions;
};

export type RawUserInfo = {
  user_id: string;
  redacted_phone_number: string;
  feature_toggles: FeatureToggle[];
};

export type UpdateCheckInput = {
  device_id: string;
  device_name: string;
  client_id: string;
  version: string;
  device_os: string;
  build_number: string;
};

export type RawUpdateCheckResult = {
  update_required: boolean;
  address_autocomplete_enabled_countries: string[];
  use_address_autocomplete_flow: boolean;
};

export type Avatar = {
  image_url: string;
  type: string;
};

export type ProfileUser = {
  name: string;
  address: Address;
  avatar: Avatar;
  mgm: MgmDetails;
};

export type RawProfileMenu = {
  highlights: unknown[];
  user: ProfileUser;
};

/** The profile tab of the app (the `profile-root` RSC page): the user and the account menu. */
export type Profile = {
  firstName: string;
  lastName: string;
  avatarUrl: string | null;
  /** Whether the user has a Family membership. */
  hasMembership: boolean;
  /** The preferred delivery address, or `null` when the page has none. */
  address: ProfileAddress | null;
  /** The account menu entries in app order, e.g. orders, parcels, payment methods. */
  menu: ProfileMenuEntry[];
};

export type ProfileAddress = {
  street: string;
  houseNumber: number | null;
  /** E.g. "A", or `null` when the address has none. */
  houseNumberExtension: string | null;
  postcode: string;
  city: string;
};

export type ProfileMenuEntry = {
  /** Picnic's id for the entry, e.g. "orders" or "parcels". The page has no labels; the app has its own. */
  id: string;
  /** The app deeplink the entry opens, or `null`. */
  deeplink: string | null;
};

/** An avatar the user can choose. */
export type RawAvatarOption = {
  image_id: string;
  image_url: string;
  name: string;
};

/** The body of `PUT /profile-menu/avatar`. */
export type SetAvatarInput = {
  type: "STANDARD_SELECTED";
  image_id: string;
};

/** A weekly reminder to order. */
export type Reminder = {
  day_of_week: "MONDAY" | "TUESDAY" | "WEDNESDAY" | "THURSDAY" | "FRIDAY" | "SATURDAY" | "SUNDAY";
  /** The hour and the minutes, e.g. `[20, 30]`. */
  time_of_day: [number, number];
};

export type RawReminders = {
  reminders: Reminder[];
};

/** What helps the driver find an address. */
export type AddressSpecification = {
  building_type: "HOUSE" | "APARTMENT" | (string & {});
  /** The name of the building. */
  building_identifier?: string | null;
  floor?: number | null;
  apartment_number?: string | null;
  front_door_guidance?: string | null;
  /** The name on the intercom. */
  intercom?: string | null;
  additional_details?: string | null;
  /** For a house the type is "HOUSE"; for an apartment it says which door the code opens. */
  access_codes?: { type: "HOUSE" | "GATE" | "FIRST_DOOR" | "SECOND_DOOR" | "ELEVATOR" | (string & {}); code: string }[] | null;
  elevator?: boolean | null;
};

export type RawAddressSpecification = {
  user_id: string;
  address_id: string;
  delivery_instruction: string | null;
  updated_at: number;
  address_specification: AddressSpecification;
};

/** The body of `POST /address-specifications`. */
export type AddressSpecificationInput = {
  address_id: string;
  delivery_instruction?: string | null;
  address_specification: AddressSpecification;
};

/** The body of `POST /user-gift-campaigns/selection`. */
export type SelectGiftInput = {
  user_campaign_id: string;
  selected_article_id?: string;
  status: "ACCEPTED" | "REJECTED";
};
