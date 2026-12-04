'use client';

import { countryDisplayName } from '@utils/countries';
import { FlagIcon } from '@ui/CountryFlag/FlagIcon';

interface Props {
  /** Stored country (IOC preferred). */
  countryCode: string;
  height?: number;
  label?: string;
  width?: number;
  iconOnly?: boolean;
}

export const Country = ({ countryCode, height = 22, label, width = 22, iconOnly = false }: Props) => {
  if (!countryCode || countryCode === 'N/A') {
    return <span>N/A</span>;
  }

  const name = label || countryDisplayName(countryCode);

  return (
    <div className="flex items-center gap-1">
      <FlagIcon country={countryCode} height={height} title={name} width={width} />
      {!iconOnly && name && <span>{name}</span>}
    </div>
  );
};

export default Country;