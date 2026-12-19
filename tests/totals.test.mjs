import test from "node:test";
import assert from "node:assert/strict";
import { totalsByCurrency } from "../src/utils/totals.ts";

const t = (type, amount, currency) => ({ type, amount, currency });

test("currencies are never added together", () => {
  const totals = totalsByCurrency([
    t("expense", 20, "USD"),
    t("expense", 400, "INR"),
    t("expense", 250, "INR"),
    t("income", 900, "INR"),
    t("self_transfer", 75, "EUR"),
  ]);
  assert.deepEqual(totals, [
    { currency: "INR", income: 900, expense: 650, investment: 0 },
    { currency: "USD", income: 0, expense: 20, investment: 0 },
  ]);
});

test("nothing to total", () => assert.deepEqual(totalsByCurrency([]), []));
