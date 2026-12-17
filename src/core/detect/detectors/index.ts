import type { Detector } from "../../types.ts";
import { email } from "./email.ts";
import { phone, phoneParty, statedPhone } from "./phone.ts";
import { ipv4, ipv6 } from "./ip.ts";
import { mac } from "./mac.ts";
import { creditCard } from "./creditCard.ts";
import {
  account,
  device,
  identityNumber,
  labelledIdentifier,
  lastDigits,
  maskedNumber,
  wallet,
} from "./identifiers.ts";
import { iban } from "./iban.ts";
import { jwt } from "./jwt.ts";
import { apiKey } from "./apiKey.ts";
import {
  authHeader,
  awsSecret,
  botToken,
  commandSecret,
  cookie,
  linkToken,
  password,
  passwordHash,
  privateKey,
  sessionId,
  statedSecret,
  token,
  urlCredentials,
  webhook,
} from "./secret.ts";
import { encodedText } from "./encodedText.ts";
import { traits } from "./traits.ts";
import { uuid } from "./uuid.ts";
import { hostname } from "./hostname.ts";
import { person } from "./person.ts";
import { statedPerson } from "./personText.ts";
import { speaker } from "./speaker.ts";
import { remoteHost, systemHost, systemLogin, tenant, windowsSid } from "./systemText.ts";
import { username } from "./username.ts";
import { address, city, postcode, street } from "./address.ts";
import { org } from "./org.ts";
import { birthDate, statedBirthDate } from "./birthDate.ts";
import { coordinates, statedCoordinates } from "./coordinates.ts";
import { cardCode, cardExpiry, cardTrack, statedCardCode, statedCardExpiry } from "./cardFields.ts";

/**
 * Country-neutral detectors, always on. Anything that only makes sense inside
 * one country's document lives in a pack (src/core/packs). Declaration order is
 * the tie-break for equal-tier, equal-length overlaps.
 */
export const builtins: Detector[] = [
  cardTrack,
  creditCard,
  cardCode,
  statedCardCode,
  cardExpiry,
  statedCardExpiry,
  iban,
  account,
  identityNumber,
  device,
  wallet,
  labelledIdentifier,
  maskedNumber,
  lastDigits,
  jwt,
  password,
  sessionId,
  token,
  authHeader,
  awsSecret,
  passwordHash,
  botToken,
  linkToken,
  commandSecret,
  statedSecret,
  cookie,
  urlCredentials,
  webhook,
  privateKey,
  apiKey,
  encodedText,
  email,
  mac,
  ipv6,
  ipv4,
  phone,
  statedPhone,
  uuid,
  windowsSid,
  hostname,
  systemHost,
  remoteHost,
  tenant,
  username,
  systemLogin,
  person,
  statedPerson,
  speaker,
  street,
  city,
  postcode,
  address,
  org,
  birthDate,
  statedBirthDate,
  coordinates,
  statedCoordinates,
  phoneParty,
  ...traits,
];
