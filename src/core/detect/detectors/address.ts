import type { KeyDetector, SemanticDetector } from "../../types.ts";
import { generators } from "../../generate/generators.ts";

export const address: SemanticDetector = {
  id: "address",
  label: "Address",
  type: "address",
  kind: "semantic",
  enabled: true,
  labels: ["address", "location"],
  keys: /address(?:es|_?\d+)?$|(?:^|_)addr(?:ess)?_?\d?$/i,
  generate: generators.address,
};

// Address components under their own keys. A `city` or `zip` field holds one
// part of an address; replacing it with a whole street address would corrupt
// the record. Declared before `address` in the registry so the keyed lookup
// prefers the narrower match (`address_line1` is a street, not an address).
export const street: KeyDetector = {
  id: "street",
  label: "Street",
  type: "street",
  kind: "key",
  enabled: true,
  keys: /street|address_?line|^(?:line|addr)_?[12]$/i,
  // `line1` is also a line of code or text.
  accepts: (value, key) => !/^line/i.test(key) || /\d.*\p{L}|\p{L}.*\d/u.test(value),
  generate: generators.street,
};

export const city: KeyDetector = {
  id: "city",
  label: "City",
  type: "city",
  kind: "key",
  enabled: true,
  keys: /(?:^|_)(?:city|town|city_?name|(?:birth_?place|place_?of_?birth)|county)$|locality/i,
  generate: generators.city,
};

export const postcode: KeyDetector = {
  id: "postcode",
  label: "Postal code",
  type: "postcode",
  kind: "key",
  enabled: true,
  keys: /(?:zip(?:_?code)?|post_?code|postal(?:_?code)?)$/i,
  generate: generators.postcode,
};
