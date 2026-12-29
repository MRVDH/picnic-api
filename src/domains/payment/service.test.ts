import { recordingClient, RequestCase } from "../request.fixtures";
import { PaymentService } from "./service";

const cases: RequestCase<PaymentService>[] = [
  ["getWalletTransactionStatus", (s) => s.getWalletTransactionStatus("t/1"), "GET", "/wallet/transactions/t%2F1/summary", null],
  ["addPaymentOption", (s) => s.addPaymentOption({ payment_method: "IDEAL", selected_brand: "BANK" }), "POST", "/payment-profile/payment-options", { payment_method: "IDEAL", selected_brand: "BANK" }],
  ["updatePaymentOption", (s) => s.updatePaymentOption("o1", { payment_method: "IDEAL" }), "PUT", "/payment-profile/payment-options/o1", { payment_method: "IDEAL" }],
  ["deletePaymentOption", (s) => s.deletePaymentOption("o1"), "DELETE", "/payment-profile/payment-options/o1", null],
  ["setPreferredPaymentOption", (s) => s.setPreferredPaymentOption("o1"), "PUT", "/payment-profile/preferred-payment-option/o1", null],
  ["getDebts", (s) => s.getDebts(), "GET", "/wallet/debts", null],
  ["getDebt", (s) => s.getDebt("d1"), "GET", "/wallet/debts/d1", null],
  ["initiateDebtPayment", (s) => s.initiateDebtPayment("d1", "https://example.com/return"), "POST", "/wallet/debts/payments", { delivery_id: "d1", return_url: "https://example.com/return" }],
];

it.each(cases)("PaymentService.%s sends the app's request", async (_name, call, method, path, body) => {
  const { http, sent } = recordingClient();
  await call(new PaymentService(http));
  expect(sent).toEqual([expect.objectContaining({ method, path, body })]);
});
