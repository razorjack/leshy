import type { CustomDetector, KeyDetector, StructuralDetector } from "../../types.ts";
import { generators } from "../../generate/generators.ts";
import { afterLabel } from "./labelled.ts";

// The card number is structural (Luhn); its companions are only recognisable
// by name. Together with the number they are enough to charge the card.
export const cardCode: KeyDetector = {
  id: "card-code",
  label: "Card security code",
  type: "card-code",
  kind: "key",
  enabled: true,
  keys: /^(?:(?:cvv2?|cvc2?)(?:_?code)?|csc|cid|card_?(?:code|verification\w*)|security_?code)$/i,
  generate: generators["card-code"],
};

export const cardExpiry: KeyDetector = {
  id: "card-expiry",
  label: "Card expiry",
  type: "card-expiry",
  kind: "key",
  enabled: true,
  keys: /^(?:card_?)?(?:exp(?:iry|iration|ires)?(?:_?date)?|exp_?(?:month|year|mm|yy)|valid_?(?:thru|until|to))$/i,
  // `expires: 3600` and `valid_until: 2026-12-01T10:00:00Z` belong to a session.
  accepts: (value) =>
    !/^\d{3,}$|^\d{4}-\d{2}-\d{2}/.test(value) ||
    /^(?:20\d{2}|(?:0[1-9]|1[0-2])\d{2})$/.test(value),
  generate: generators["card-expiry"],
};

/** "exp 12/27 cvv 123" next to a card number. */
export const statedCardCode: CustomDetector = {
  id: "stated-card-code",
  label: "Card security code in text",
  type: "card-code",
  kind: "custom",
  enabled: true,
  match: (input) =>
    afterLabel(input, String.raw`\b(?:cvv2?|cvc2?|csc|security code)`, String.raw`\d{3,4}(?!\d)`),
  generate: generators["card-code"],
};

export const statedCardExpiry: CustomDetector = {
  id: "stated-card-expiry",
  label: "Card expiry in text",
  type: "card-expiry",
  kind: "custom",
  enabled: true,
  match: (input) =>
    afterLabel(
      input,
      String.raw`\b(?:exp(?:iry|ires|iration)?(?: date)?|valid thru)\.?`,
      String.raw`(?:0[1-9]|1[0-2])\/(?:20)?\d{2}(?![\d/])`,
    ),
  generate: generators["card-expiry"],
};

/** Magnetic stripe data: number, holder and expiry in one string. */
export const cardTrack: StructuralDetector = {
  id: "card-track",
  label: "Card track data",
  type: "secret",
  kind: "structural",
  enabled: true,
  match: /%B\d{12,19}\^[^^\r\n]{2,26}\^\d{4,40}\??|;\d{12,19}=\d{7,30}\?/g,
  validate: () => true,
  generate: generators.secret,
};
