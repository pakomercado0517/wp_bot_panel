import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { voidOperatorPayment } from "@/api/operator";
import type { Payment } from "@/api/types";
import {
  billingErrorMessage,
  formatAmount,
  formatBillingDate,
  formatPaidOn,
  PAYMENT_METHOD_LABELS,
} from "@/features/operator/billing-ui";

type PaymentHistoryProps = {
  businessId: string;
  businessName: string;
  timezone: string;
  paidUntil: string | null;
  payments: Payment[];
  operatorKey: string;
  onAccessError: (error: unknown) => boolean;
  onChanged: () => Promise<void>;
};

export function PaymentHistory({
  businessId,
  businessName,
  timezone,
  paidUntil,
  payments,
  operatorKey,
  onAccessError,
  onChanged,
}: PaymentHistoryProps) {
  const [voidError, setVoidError] = useState<string | null>(null);

  const voidMutation = useMutation({
    mutationFn: (paymentId: string) =>
      voidOperatorPayment(businessId, paymentId, operatorKey),
    onError: (error: unknown) => {
      if (!onAccessError(error)) {
        setVoidError(billingErrorMessage(error));
      }
    },
    onSettled: async (_data, error) => {
      if (!onAccessError(error)) {
        await onChanged();
      }
    },
  });

  function handleVoid(payment: Payment) {
    const confirmed = window.confirm(
      `¿Anular el pago de ${formatAmount(payment.amount, payment.currency)} de ${businessName}? El negocio puede quedar suspendido.`,
    );
    if (!confirmed) {
      return;
    }
    setVoidError(null);
    voidMutation.mutate(payment.id);
  }

  return (
    <div className="flex flex-col gap-gutter-sm">
      <h3 className="font-label text-label-lg">Historial</h3>
      {voidError ? (
        <p className="font-body text-body-sm text-destructive" role="alert">
          {voidError}
        </p>
      ) : null}
      {payments.length === 0 ? (
        <p className="font-body text-body-sm text-light-on-surface-variant">
          Todavía no hay pagos registrados.
        </p>
      ) : (
        <ul className="divide-y divide-light-outline-variant/50 rounded border border-light-outline-variant">
          {payments.map((payment) => {
            const voided = payment.voidedAt !== null;
            // El backend solo anula el pago que define la vigencia actual.
            const voidable = !voided && payment.periodEnd === paidUntil;
            return (
              <li
                key={payment.id}
                className="flex flex-col gap-gutter-xs px-gutter-md py-gutter-sm sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 flex-col gap-gutter-xs">
                  <p className="font-body text-body-md">
                    <span className={voided ? "line-through" : undefined}>
                      {formatAmount(payment.amount, payment.currency)}
                    </span>{" "}
                    · {PAYMENT_METHOD_LABELS[payment.method]} ·{" "}
                    {formatPaidOn(payment.paidOn)}
                    {voided ? (
                      <span className="ml-gutter-sm rounded-full bg-light-error-container px-gutter-sm py-0.5 font-label text-label-md text-light-error">
                        Anulado
                      </span>
                    ) : null}
                  </p>
                  <p className="wrap-break-words font-body text-body-sm text-light-on-surface-variant">
                    {payment.months === 1 ? "1 mes" : `${payment.months} meses`}
                    , del {formatBillingDate(payment.periodStart, timezone)} al{" "}
                    {formatBillingDate(payment.periodEnd, timezone)}
                    {payment.reference ? ` · Ref. ${payment.reference}` : ""}
                  </p>
                </div>
                {voidable ? (
                  <button
                    type="button"
                    disabled={voidMutation.isPending}
                    onClick={() => handleVoid(payment)}
                    className="w-fit shrink-0 rounded border border-light-outline-variant px-gutter-sm py-gutter-xs font-label text-label-md text-light-error disabled:opacity-60"
                  >
                    {voidMutation.isPending ? "Anulando…" : "Anular"}
                  </button>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
