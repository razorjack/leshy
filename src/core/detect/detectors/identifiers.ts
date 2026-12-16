import type { KeyDetector } from "../../types.ts";
import { generators } from "../../generate/generators.ts";

export const account: KeyDetector = {
  id: "account",
  label: "Bank account",
  type: "account",
  kind: "key",
  enabled: true,
  keys: /^(?:(?:bank_?)?account_?(?:number|no)|bank_?account|routing_?number|sort_?code)$/i,
  generate: generators.identifier,
};

export const identityNumber: KeyDetector = {
  id: "identity-number",
  label: "Personal identifier",
  type: "identifier",
  kind: "key",
  enabled: true,
  keys: /^(?:mrn|(?:passport|national|insurance|medical_?record|student|patient|employee|member|driver[s]?_?licen[cs]e)(?:_?(?:number|no|id))?|ssn_?last_?4|card_?last_?4)$/i,
  generate: generators.identifier,
};

export const device: KeyDetector = {
  id: "device",
  label: "Device or vehicle identifier",
  type: "identifier",
  kind: "key",
  enabled: true,
  keys: /^(?:imei|vin|serial_?number|licen[cs]e_?plate|(?:device|advertising)_?(?:id|uuid))$/i,
  generate: generators.identifier,
};
