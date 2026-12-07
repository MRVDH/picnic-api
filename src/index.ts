import HttpClient from "./http-client";
import { ApiConfig } from "./types/common";

import { AppService } from "./domains/app/service";
import { PageClient } from "./pages/page-client";
import { AuthService } from "./domains/auth/service";
import { UserService } from "./domains/user/service";
import { CatalogService } from "./domains/catalog/service";
import { CartService } from "./domains/cart/service";
import { CheckoutService } from "./domains/checkout/service";
import { DeliveryService } from "./domains/delivery/service";
import { PaymentService } from "./domains/payment/service";
import { ConsentService } from "./domains/consent/service";
import { CustomerServiceService } from "./domains/customer-service/service";
import { ContentService } from "./domains/content/service";
import { RecipeService } from "./domains/recipe/service";
import { PicnicApiError, isPicnicApiError } from "./errors/api-error";
import { CheckoutIssueError, isCheckoutIssueError } from "./errors/checkout-error";
import { UnexpectedPageFormatError, isUnexpectedPageFormatError } from "./errors/page-format-error";
import { ProductNotFoundError, isProductNotFoundError } from "./errors/product-not-found-error";
import * as PublicTypes from "./types/public";

class PicnicClient extends HttpClient {
  /**
   * Error thrown when Picnic answers with an error status. It carries the `status` and Picnic's
   * error `code` (e.g. `AUTH_INVALID_CRED` for a wrong password, `OTP_NOT_VALID` for a wrong 2FA code).
   */
  static readonly PicnicApiError = PicnicApiError;
  static readonly isPicnicApiError = isPicnicApiError;
  /**
   * Error thrown when the cart cannot proceed to checkout (e.g. alcohol age check).
   * Exposed so consumers can catch it by type without deep-importing internals.
   */
  static readonly CheckoutIssueError = CheckoutIssueError;
  static readonly isCheckoutIssueError = isCheckoutIssueError;
  /** Error thrown when a page is served in a different format (Fusion or RSC) than the method expects. */
  static readonly UnexpectedPageFormatError = UnexpectedPageFormatError;
  static readonly isUnexpectedPageFormatError = isUnexpectedPageFormatError;
  /** Error thrown by `catalog.getProduct` when the product doesn't exist or isn't available. */
  static readonly ProductNotFoundError = ProductNotFoundError;
  static readonly isProductNotFoundError = isProductNotFoundError;

  public readonly app: AppService;
  public readonly auth: AuthService;
  public readonly user: UserService;
  public readonly catalog: CatalogService;
  public readonly cart: CartService;
  public readonly checkout: CheckoutService;
  public readonly delivery: DeliveryService;
  public readonly payment: PaymentService;
  public readonly consent: ConsentService;
  public readonly customerService: CustomerServiceService;
  public readonly content: ContentService;
  public readonly recipe: RecipeService;

  /**
   * Creates a new Picnic API client.
   * @param {ApiConfig} [options] Configuration for the client.
   * @param {string} [options.countryCode="NL"] The country code for the API endpoint.
   * @param {string} [options.apiVersion="15"] The API version to use.
   * @param {string} [options.authKey] An existing auth key to skip the login step.
   * @param {string} [options.url] A custom API endpoint URL.
   */
  constructor(options?: ApiConfig) {
    super(options);

    // Every service reads pages through one client, so they share its chunk and action id caches.
    const pages = new PageClient(this);
    this.app = new AppService(this, pages);
    this.auth = new AuthService(this);
    this.user = new UserService(this, pages);
    this.catalog = new CatalogService(this, pages);
    this.cart = new CartService(this, pages);
    this.checkout = new CheckoutService(this);
    this.delivery = new DeliveryService(this);
    this.payment = new PaymentService(this);
    this.consent = new ConsentService(this);
    this.customerService = new CustomerServiceService(this);
    this.content = new ContentService(this);
    this.recipe = new RecipeService(this, pages, this.catalog);
  }
}

declare namespace PicnicClient {
  /** Public types by domain, e.g. PicnicClient.Types.delivery.DeliverySummary. */
  export import Types = PublicTypes;
}

export = PicnicClient;
