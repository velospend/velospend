import { useCallback } from "react";
import { usePrivacyStore } from "../store/usePrivacyStore";
import { formatMoney, HIDDEN_AMOUNT, MoneyOptions } from "../utils";

/** Money formatter that masks amounts while the user has balances hidden. */
export const useMoney = () => {
  const isHidden = usePrivacyStore((s) => s.isHidden);
  return useCallback(
    (amount: number, options?: MoneyOptions) =>
      isHidden ? HIDDEN_AMOUNT : formatMoney(amount, options),
    [isHidden]
  );
};
