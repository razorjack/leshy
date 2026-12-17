import type { KeyDetector } from "../../types.ts";
import { generators } from "../../generate/generators.ts";

// A coordinate pair pins a person to a doorstep. Bare decimals have no shape
// of their own, so only the key names them.
export const coordinates: KeyDetector = {
  id: "coordinates",
  label: "Coordinates",
  type: "geo",
  kind: "key",
  enabled: true,
  keys: /(?:^|_)(?:lat|latitude|lng|lon|long|longitude|lat_?l(?:ng|on)|gps|coords?|coordinates|geo(?:location)?|position|location|point)$/i,
  // A position or location is a place name or an offset unless it is a pair.
  accepts: (value, key) =>
    !/(?:gps|position|location|point)$/i.test(key) ||
    /^-?\d{1,3}\.\d{2,},\s*-?\d{1,3}\.\d{2,}$/.test(value),
  generate: generators.geo,
};
