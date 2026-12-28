import type HttpClient from "../../http-client";
import {
  DebtPaymentInput,
  PaymentOptionInput,
  RawDebtPayment,
  RawDebts,
  RawPaymentProfile,
  RawWalletTransactionStatus,
  WalletTransaction,
  RawWalletTransactionSummary,
  RawWalletTransaction,
  WalletTransactionsInput,
} from "./types";
import { extractWalletTransaction } from "./wallet-transaction";

export class PaymentService {
  constructor(private http: HttpClient) {}

  /**
   * Returns payment profile information.
   */
  getPaymentProfile(): Promise<RawPaymentProfile> {
    return this.http.sendRequest<null, RawPaymentProfile>("GET", `/payment-profile`, null, { includePicnicHeaders: true });
  }

  /**
   * Returns a page of wallet transactions.
   * @param {number} pageNumber The page number to retrieve (1-based; minimum 1).
   */
  getWalletTransactions(pageNumber: number): Promise<RawWalletTransactionSummary[]> {
    return this.http.sendRequest<WalletTransactionsInput, RawWalletTransactionSummary[]>("POST", `/wallet/transactions`, { page_number: pageNumber });
  }

  /**
   * Returns a payment (or refund) as the app's wallet shows it: the amount, the order lines it
   * covers (read like the cart's), the substituted products, deposits and the payment method.
   * @param {string} walletTransactionId The id of the transaction.
   */
  async getWalletTransaction(walletTransactionId: string): Promise<WalletTransaction> {
    const raw = await this.http.sendRequest<null, RawWalletTransaction>("GET", `/wallet/transactions/${encodeURIComponent(walletTransactionId)}`);
    return extractWalletTransaction(walletTransactionId, raw);
  }

  /**
   * Returns a transaction's status and payment method, without its order lines.
   * @param {string} walletTransactionId The id of the transaction.
   */
  getWalletTransactionStatus(walletTransactionId: string): Promise<RawWalletTransactionStatus> {
    return this.http.sendRequest<null, RawWalletTransactionStatus>("GET", `/wallet/transactions/${encodeURIComponent(walletTransactionId)}/summary`, null, { includePicnicHeaders: true });
  }

  /**
   * Adds a payment method to the profile. The app adds a card through a separate card vault, which
   * this doesn't support.
   * @param {PaymentOptionInput} option The payment method, from `payment_methods` in the profile.
   */
  addPaymentOption(option: PaymentOptionInput): Promise<void> {
    return this.http.sendRequest<PaymentOptionInput, void>("POST", `/payment-profile/payment-options`, option, { includePicnicHeaders: true });
  }

  /**
   * Changes a stored payment method, except a card (see {@link addPaymentOption}).
   * @param {string} paymentOptionId The id, from `stored_payment_options` in the profile.
   * @param {PaymentOptionInput} option The new details.
   */
  updatePaymentOption(paymentOptionId: string, option: PaymentOptionInput): Promise<void> {
    return this.http.sendRequest<PaymentOptionInput, void>("PUT", `/payment-profile/payment-options/${encodeURIComponent(paymentOptionId)}`, option, { includePicnicHeaders: true });
  }

  /**
   * Removes a stored payment method.
   * @param {string} paymentOptionId The id, from `stored_payment_options` in the profile.
   */
  deletePaymentOption(paymentOptionId: string): Promise<void> {
    return this.http.sendRequest<null, void>("DELETE", `/payment-profile/payment-options/${encodeURIComponent(paymentOptionId)}`, null, { includePicnicHeaders: true });
  }

  /**
   * Makes a stored payment method the preferred one, which pays for the next orders.
   * @param {string} paymentOptionId The id, from `stored_payment_options` in the profile.
   */
  setPreferredPaymentOption(paymentOptionId: string): Promise<void> {
    return this.http.sendRequest<null, void>("PUT", `/payment-profile/preferred-payment-option/${encodeURIComponent(paymentOptionId)}`, null, { includePicnicHeaders: true });
  }

  /**
   * Returns the deliveries that still have to be paid.
   */
  getDebts(): Promise<RawDebts> {
    return this.http.sendRequest<null, RawDebts>("GET", `/wallet/debts`, null, { includePicnicHeaders: true });
  }

  /**
   * Returns the details of the debt of one delivery.
   * @param {string} debtId The id of the debt, from {@link getDebts}.
   */
  getDebt(debtId: string): Promise<unknown> {
    return this.http.sendRequest<null, unknown>("GET", `/wallet/debts/${encodeURIComponent(debtId)}`, null, { includePicnicHeaders: true });
  }

  /**
   * Starts the payment of a delivery's debt. Follow it with {@link getWalletTransactionStatus},
   * using the `transaction_id` of the result.
   * @param {string} deliveryId The id of the delivery.
   * @param {string} returnUrl Where the payment provider sends the user afterwards.
   */
  initiateDebtPayment(deliveryId: string, returnUrl: string): Promise<RawDebtPayment> {
    return this.http.sendRequest<DebtPaymentInput, RawDebtPayment>("POST", `/wallet/debts/payments`, { delivery_id: deliveryId, return_url: returnUrl }, { includePicnicHeaders: true });
  }
}
