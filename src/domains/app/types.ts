import type { FusionComponent } from "../../pages/fusion";
import type { ProductTile, PromotionGroup } from "../catalog/types";
import type { RecipeSummary } from "../recipe/types";

export type RawDeeplinkResolution = {
  url: string;
};

// ---
// Messages
// ---

/**
 * Where in the app the message is shown.
 * Maps to `Message.DisplayPosition` in the Android app.
 */
export type MessageDisplayPosition = "PROMPT" | "MESSAGE_BAR" | "ORDER_CONFIRMATION" | "STOREFRONT_DIALOG" | "UNSUPPORTED";

/**
 * A single in-app message (popup, banner, order-confirmation card, etc.).
 * Maps to `Message` in the Android app.
 */
export type Message = {
  display_position: MessageDisplayPosition;
  send_correlation_id: string;
  sent_time: number; // Unix timestamp in milliseconds
  expiry_time: number; // Unix timestamp in milliseconds
  user_id: string;
  target_entity_id: string | null;
  content: {
    pml_version: string;
    component: FusionComponent;
    images: Record<string, string>;
    tracking_attributes: { template_variant_id: string; entity_ids: string[] };
  };
};

/**
 * Response wrapper for the /messages endpoint.
 * Maps to `MessagesWrapper` in the Android app.
 */
export type RawMessages = {
  messages: Message[];
  query_interval: number | null; // polling interval in milliseconds
};

// ─── Bootstrap ───────────────────────────────────────────────────────────────

// ─── Enums ───────────────────────────────────────────────────────────────────

export type TabType = "PAGE" | "CART" | "LEGACY_SEARCH" | "SEARCH" | "UNSUPPORTED" | string;

export type TabDecoratorType = "GIFT" | "NOTIFICATION" | "PRICE_BALLOON" | "NOTIFY_TAP" | "UNSUPPORTED" | string;

export type TabTargetType = "PICNIC_PAGE_REFERENCE" | "DEEPLINK" | "UNSUPPORTED" | string;

export type TabIconType = "PRESET" | "BASE_64" | "UNSUPPORTED" | string;

export type DynamicIconConfigType = "CART_VALUE" | "UNSUPPORTED" | string;

/**
 * Preset tab bar icons. App 1.251.0 knows only the `_2` variants, `CHECKMARK`, `TRANSFER_PLANNER`,
 * `HEART`, `POT`, `SEARCH` and `UNSUPPORTED`; the others are kept because older app versions use them.
 */
export type PresetIcon =
  | "BASKET"
  | "BASKET_2"
  | "ACTIVE_PROMO"
  | "CHECKMARK"
  | "EPV"
  | "EPV_2"
  | "HEART"
  | "POT"
  | "PROFILE"
  | "PROMO"
  | "ROCKET"
  | "ROCKET_2"
  | "SEARCH"
  | "SEARCH_2"
  | "STOREFRONT"
  | "STOREFRONT_2"
  | "TROLLEY"
  | "TROLLEY_2"
  | "TRANSFER_PLANNER"
  | "UNSUPPORTED"
  | string;

// ─── Icons ───────────────────────────────────────────────────────────────────

/** Dynamic cart-value-based icon config (e.g. show different icon based on cart value). */
export type CartValueDynamicIconConfig = {
  type: "CART_VALUE";
  lower_bound?: number | null;
  upper_bound?: number | null;
};

export type UnsupportedDynamicIconConfig = {
  type: "UNSUPPORTED" | string;
};

export type DynamicIconConfig = CartValueDynamicIconConfig | UnsupportedDynamicIconConfig;

/** Preset (vector/SVG) icon tab bar item. */
export type PresetTabIcon = {
  type: "PRESET";
  preset?: PresetIcon | null;
  dynamic_config?: DynamicIconConfig | null;
  allow_tint_color?: boolean | null;
};

/** Base64-encoded image tab bar icon. */
export type Base64TabIcon = {
  type: "BASE_64";
  value?: string | null;
  dynamic_config?: DynamicIconConfig | null;
  allow_tint_color?: boolean | null;
};

export type UnsupportedTabIcon = {
  type: "UNSUPPORTED" | string;
  allow_tint_color?: boolean | null;
};

export type TabIcon = PresetTabIcon | Base64TabIcon | UnsupportedTabIcon;

/** Icon configuration for a tab bar item, including default and highlighted states. */
export type IconConfig = {
  icons: TabIcon[];
  highlight_icons?: TabIcon[] | null;
  color: string;
  highlight_color: string;
};

// ─── Tab Target ───────────────────────────────────────────────────────────────

/** Navigates to an internal Picnic page by reference. */
export type PageTabTarget = {
  type: "PICNIC_PAGE_REFERENCE";
  reference: string;
  request_params?: Record<string, string> | null;
};

/** Opens an external deep-link URL. */
export type DeeplinkTabTarget = {
  type: "DEEPLINK";
  deeplink?: string | null;
};

export type UnsupportedTabTarget = {
  type: "UNSUPPORTED" | string;
};

export type TabTarget = PageTabTarget | DeeplinkTabTarget | UnsupportedTabTarget;

// ─── Tab Decorator ────────────────────────────────────────────────────────────

/** Controls a visual badge/decorator rendered on top of a tab icon. */
export type TabDecorator = {
  type: TabDecoratorType;
  /** Display positions that trigger this decorator's notification dot. */
  display_positions_to_notify?: string[] | null;
};

// ─── Tab Accessibility ────────────────────────────────────────────────────────

export type TabAccessibility = {
  label: string;
  hint: string;
};

// ─── Message Behaviour ────────────────────────────────────────────────────────

/** Defines which display positions this tab renders messages for. */
export type MessageBehaviour = {
  display_positions_to_render: string[];
};

/** Global message polling configuration; defines which positions are polled. */
export type GeneralMessageBehaviour = {
  display_positions_to_poll: string[];
};

// ─── Tab ─────────────────────────────────────────────────────────────────────

export type BootstrapTab = {
  id: string;
  tab_type: TabType;
  analytics_id?: string | null;
  icon_config: IconConfig;
  message_behaviour: MessageBehaviour;
  tab_decorators?: TabDecorator[] | null;
  accessibility: TabAccessibility;
  /** Navigation target; omitted for tabs that handle navigation internally (e.g. CART). */
  target?: TabTarget | null;
  header?: string | null;
  title?: string | null;
  title_config?: TitleConfig | null;
};

export type TitleConfig = {
  title: string;
  color: string;
  highlight_color: string;
};

// ─── Third-party Configs ──────────────────────────────────────────────────────

/** Braze SDK initialisation token. */
export type BrazeConfig = {
  authentication_token: string;
};

/** Datadog RUM / APM configuration. */
export type DatadogConfig = {
  rum_session_sample_rate: number;
  apm_trace_sample_rate: number;
};

// ─── In-app Feature Config ────────────────────────────────────────────────────

/** Timeout for the pre-checkout upsell check before the cart proceeds. */
export type CartPreCheckoutUpsellConfig = {
  timeout_ms: number | null;
};

export type InAppFeatureConfig = {
  cart_pre_checkout_upsell_check?: CartPreCheckoutUpsellConfig | null;
  /**
   * Base URL of the JavaScript chunks for the client components of RSC pages, e.g.
   * `https://pages-prod.nl.picnicinternational.com/store`. A chunk id from an RSC module
   * reference is fetched from `<base>/<chunk id>.script.bundle`.
   */
  client_component_cdn_base_url?: string | null;
};

/** The root response returned by `GET /bootstrap`. */
export type RawBootstrapData = {
  landing_tab_id: string;
  tabs: BootstrapTab[];
  general_message_behaviour: GeneralMessageBehaviour;
  datadog_config: DatadogConfig | null;
  braze_config: BrazeConfig | null;
  in_app_feature_config: InAppFeatureConfig | null;
  first_time_user: boolean;
};

// ─── CMF pages ───────────────────────────────────────────────────────────────

/**
 * A page of Picnic's content engine (CMF), such as the home page and the theme pages: the sections
 * the server picks for the customer, in page order. See `app.getHomePage` and the `cmf` of
 * `catalog.getProductPage`.
 */
export type CmfPage = {
  /** The page id, e.g. `home_page_root`. */
  pageId: string;
  /** Theme colors of the page: design tokens and palette names (`YELLOW2`) to hex values. */
  tokens: Record<string, string>;
  /** The tabs the app divides the sections over, with the first one open; empty when the page has no tabs. */
  tabs: CmfTab[];
  /** How the app shows the tabs: "segmented" is an underlined tab bar with icons, "pill" a row of pills. */
  tabStyle: "segmented" | "pill";
  /** The sections of all tabs; a section's `tabId` has the tab it is in. */
  sections: CmfSection[];
};

/** A tab of a CMF page, e.g. "Supermarkt" and "Versmarkt" on the home page. */
export type CmfTab = {
  id: string;
  title: string;
  /** The key of the tab's icon, e.g. `familyStoresSupermarket`, or `null`. The app bundles these icons; Picnic doesn't serve them as images. */
  iconKey: string | null;
};

/** A section of a CMF page: an optional title and the blocks below it. */
export type CmfSection = {
  /** The id of the section's title or first block, e.g. `home_07_usuals_title`; can be empty. */
  id: string;
  /** The id of the tab the section is in, or `null` when it is outside tabs. */
  tabId: string | null;
  title: CmfSectionTitle | null;
  blocks: CmfBlock[];
};

/** The title of a section, e.g. "Opnieuw bestellen >". */
export type CmfSectionTitle = {
  text: string;
  /** The deep link the title opens, or `null` when it opens nothing. */
  deeplink: string | null;
  /** A label before the text, e.g. "Acties" in "Acties van de week", with its color scheme (`promo`), or `null`. */
  label: { text: string; colorScheme: string | null } | null;
  /** A word after the text that the app shows between laurel leaves, e.g. "Versmarkt" in "Onze Versmarkt", or `null`. */
  laurel: string | null;
  /** Whether the app shows the title in its large size. */
  large: boolean;
};

/** A block of a section. */
export type CmfBlock =
  | {
      /** A row that scrolls sideways (or cards or pages of tiles to swipe through), or items below each other. */
      type: "carousel" | "list";
      id: string;
      /** How large the app shows the items, e.g. "featured" (hero cards), "prominent", "regular" or "compact"; `null` for the default. */
      density: string | null;
      items: CmfItem[];
    }
  | {
      type: "text";
      id: string;
      /** The text without color tags and bold markers. */
      text: string;
      /** The font size in points, e.g. 28 for a heading, or `null` for the default. */
      fontSize: number | null;
      /** Whether the whole text is bold, as in a heading. */
      bold: boolean;
    }
  | { type: "divider" }
  | CmfTabs
  | CmfPersonalPromotions
  | CmfLoyaltyTracker;

/** A row with filter pills above it, e.g. "Voor jou" and "Nieuw" on the cookbook home: one block per pill. */
export type CmfTabs = {
  type: "tabs";
  id: string;
  /** The tabs in order, with the first one selected; never empty. */
  tabs: { id: string; title: string; block: CmfBlock }[];
};

/** The personal promotions the customer picks from ("Keuzekorting"). */
export type CmfPersonalPromotions = {
  type: "personalPromotions";
  id: string;
  /** The title, e.g. "Keuzekorting". */
  title: string;
  /** The page with all personal promotions, or `null`. */
  deeplink: string | null;
  /** How many promotions the customer can still pick, or `null` when unknown. */
  remaining: number | null;
  /** How many promotions the customer can pick in total, or `null` when unknown. */
  max: number | null;
  /** The promoted products and a tile that opens all of them. */
  items: CmfItem[];
};

/** The loyalty points card ("Spaaractie"); the section title has its name and link. */
export type CmfLoyaltyTracker = {
  type: "loyaltyTracker";
  /** The background image id, a `picnic-page/...` id. */
  backgroundImageId: string | null;
  /** The headline in two parts, e.g. "Spaar voor" and the highlighted "keukenfavorieten". */
  headline: { prefix: string; highlight: string };
  /** The points the customer has, or `null` when unknown. */
  points: number | null;
  /** The text around the points, e.g. "Je hebt" and "spaarpunten". */
  pointsLabel: { prefix: string; suffix: string };
  /** The line at the bottom, e.g. "Nog 6 dagen om punten te sparen", with its icon, or `null`. */
  footer: { message: string; iconImageId: string | null } | null;
};

/** An item of a carousel or list. */
export type CmfItem =
  | { type: "product"; product: ProductTile }
  | { type: "recipe"; recipe: RecipeSummary }
  | { type: "card"; card: CmfCard }
  | { type: "link"; link: CmfLink }
  | { type: "promotionGroup"; group: PromotionGroup }
  | { type: "more"; more: CmfMoreTile };

/** An image card, e.g. a campaign banner, with its texts on or below the image. */
export type CmfCard = {
  id: string;
  imageId: string;
  /** The title without color tags; can contain line breaks. `null` when the text is in the image. */
  title: string | null;
  subtitle: string | null;
  /** The color of the texts: a palette name such as `WHITE` or a hex value, or `null` for the default. */
  textColor: string | null;
  /** Where the texts are: on the top of the image, or below it. */
  textPosition: "top" | "bottom";
  /** The width divided by the height, e.g. 0.88 for a portrait card, or `null` when unknown. */
  aspectRatio: number | null;
  /** The deep link the card opens, or `null` when it opens nothing. */
  deeplink: string | null;
};

/** A row with an image that opens a page, e.g. "Alle acties" under "Snel naar". */
export type CmfLink = {
  id: string;
  /** The title; empty when the row shows only its `laurel` word. */
  title: string;
  imageId: string | null;
  deeplink: string | null;
  /** A colored label, e.g. "1100+ producten"; the colors are palette names (`YELLOW2`) or hex values. */
  label: { text: string; backgroundColor: string | null; textColor: string | null } | null;
  /** A word after the title between laurel leaves, e.g. "Versmarkt", or `null`. */
  laurel: string | null;
  /** Whether the app shows a compact card instead of a row: without a chevron, and with the label in place of the title. */
  isCard: boolean;
};

/** A tile at the end of a row that opens the full list, e.g. "Bekijk alles". */
export type CmfMoreTile = {
  id: string;
  /** The text, or `null` when the tile shows only images. */
  text: string | null;
  deeplink: string | null;
  /** Image ids of a few products in the list. */
  imageIds: string[];
  /** How many items the full list has, or `null` when unknown. */
  totalCount: number | null;
};
