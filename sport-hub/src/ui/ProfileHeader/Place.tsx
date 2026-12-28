import { FlagIcon } from '@ui/CountryFlag';
import { countryDisplayName, getCountry } from '@utils/countries';
import styles from './styles.module.css';

type PlaceProps = {
  city?: string;
  country?: string;
};

/** Flag, city and country. Shows nothing when neither is known. */
export const Place = ({ city, country }: PlaceProps) => {
  const label = placeLabel({ city, country });
  if (!label) return null;

  return (
    <span className={styles.place}>
      {country && getCountry(country) && (
        <span aria-hidden="true" className={styles.flag}>
          <FlagIcon country={country} height={18} width={18} />
        </span>
      )}
      <span>{label}</span>
    </span>
  );
};

/** "Laax, Switzerland", or an empty string when nothing is known. */
export const placeLabel = ({ city, country }: PlaceProps) => {
  // Records without a country are stored as "-"
  const countryName = country === '-' ? undefined : countryDisplayName(country);
  return [city?.trim(), countryName].filter(Boolean).join(', ');
};
