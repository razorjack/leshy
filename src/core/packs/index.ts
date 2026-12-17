import type { CountryPack } from "../types.ts";
import { br } from "./br/index.ts";
import { ca } from "./ca/index.ts";
import { de } from "./de/index.ts";
import { es } from "./es/index.ts";
import { fr } from "./fr/index.ts";
import { gb } from "./gb/index.ts";
import { india } from "./in/index.ts";
import { it } from "./it/index.ts";
import { nl } from "./nl/index.ts";
import { pl } from "./pl/index.ts";
import { se } from "./se/index.ts";
import { us } from "./us/index.ts";

/**
 * Every country pack Leshy ships. Declaration order carries into the detector
 * list, where it is the tie-break for equal-tier overlaps (adr/0004).
 */
export const packs: CountryPack[] = [de, pl, us, gb, fr, es, it, nl, se, br, ca, india];
