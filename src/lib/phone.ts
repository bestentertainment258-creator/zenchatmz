import { parsePhoneNumberFromString, getCountries, getCountryCallingCode, type CountryCode } from "libphonenumber-js";

export const DEFAULT_COUNTRY: CountryCode = "MZ";

/** Returns the number in E.164 (e.g. +258841234567) or null when invalid. */
export function normalizePhone(input: string, country: CountryCode = DEFAULT_COUNTRY): string | null {
  const parsed = parsePhoneNumberFromString(input.trim(), country);
  if (!parsed || !parsed.isValid()) return null;
  return parsed.number;
}

export function formatPhone(e164: string | null | undefined): string {
  if (!e164) return "";
  return parsePhoneNumberFromString(e164)?.formatInternational() ?? e164;
}

const regionNames = typeof Intl !== "undefined" && "DisplayNames" in Intl ? new Intl.DisplayNames(["pt"], { type: "region" }) : null;

export const COUNTRY_OPTIONS = getCountries()
  .map((c) => ({ code: c, dial: `+${getCountryCallingCode(c)}`, name: regionNames?.of(c) ?? c }))
  .sort((a, b) => (a.code === "MZ" ? -1 : b.code === "MZ" ? 1 : a.name.localeCompare(b.name, "pt")));
