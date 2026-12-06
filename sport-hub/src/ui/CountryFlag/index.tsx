'use client';

import { countryDisplayName } from '@utils/countries';
import { FlagIcon } from './FlagIcon';

export { FlagIcon } from './FlagIcon';
export { countryIso2ForFlag } from '@utils/countries';

/**
 * Circle flag plus optional country name. Accepts IOC (preferred), ISO-2, or name.
 */
export const CountryFlag = ({
  country,
  defaultValue = 'N/A',
  size = 22,
  iconOnly = false,
}: {
  country: string;
  defaultValue?: string;
  iconOnly?: boolean;
  size?: number;
}) => {
  if (!country) return <span className="text-muted">{defaultValue}</span>;

  const countryName = countryDisplayName(country);

  return (
    <div className="flex items-center gap-2" title={countryName}>
      <FlagIcon country={country} height={size} width={size} title={countryName} />
      {!iconOnly && <span className="text-sm text-default">{countryName}</span>}
    </div>
  );
};

/** Flag plus raw IOC label (rankings country column). */
export const CountryFlagFromIoc = ({
  iocCode,
  defaultValue = 'N/A',
}: {
  iocCode: string;
  defaultValue?: string;
}) => {
  if (!iocCode || iocCode === 'N/A') {
    return <span className="text-muted">{defaultValue}</span>;
  }

  return (
    <div className="flex items-center gap-2" title={iocCode}>
      <FlagIcon country={iocCode} height={22} width={22} title={iocCode} />
      <span className="text-sm text-default">{iocCode}</span>
    </div>
  );
};