'use client';

import { DynamicFlag } from '@sankyu/react-circle-flags';
import { countryDisplayName, countryIso2ForFlag } from '@utils/countries';

type FlagIconProps = {
  /** Stored country (IOC preferred). Converted to ISO-2 for the flag SVG. */
  country: string;
  height?: number;
  title?: string;
  width?: number;
};

/**
 * SSR-safe circle flag (inline SVG). DynamicFlag bundles the registry so flags
 * render in the initial HTML without a client fetch.
 */
export function FlagIcon({ country, height = 22, title, width = 22 }: FlagIconProps) {
  const code = countryIso2ForFlag(country);
  if (!code) return null;

  const label = title ?? countryDisplayName(country);
  return <DynamicFlag code={code} height={height} title={label} width={width} />;
}