import type { CountryCode } from "libphonenumber-js";
import { COUNTRY_OPTIONS } from "@/lib/phone";

export function PhoneInput({
  country,
  onCountry,
  value,
  onChange,
}: {
  country: CountryCode;
  onCountry: (c: CountryCode) => void;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="flex h-12 overflow-hidden rounded-2xl border border-input bg-surface focus-within:ring-2 focus-within:ring-ring">
      <select
        aria-label="Indicativo do país"
        value={country}
        onChange={(e) => onCountry(e.target.value as CountryCode)}
        className="w-28 shrink-0 border-r border-input bg-transparent px-2 text-sm outline-none"
      >
        {COUNTRY_OPTIONS.map((c) => (
          <option key={c.code} value={c.code}>
            {c.code} {c.dial}
          </option>
        ))}
      </select>
      <input
        type="tel"
        inputMode="tel"
        autoComplete="tel-national"
        placeholder="84 123 4567"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full bg-transparent px-3 text-[15px] outline-none"
      />
    </div>
  );
}
