import { SelectField } from '@slacklineinternational/onsight/react';
import { currentYear } from '@utils/season';

const FIRST_COMP_YEAR = 2017;

type Props = {
  id: string;
  value: string;
  onChange: (season: string) => void;
  label?: string;
};

export default function SeasonSelectField({
  id,
  value,
  onChange,
  label = 'Season',
}: Props) {
  const year = currentYear();
  const options = [
    { value: 'LAST_3_YEARS', label: 'Last 3 Years' },
    ...Array.from({ length: year - FIRST_COMP_YEAR + 1 }, (_, i) => {
      const y = String(year - i);
      return { value: y, label: y };
    }),
  ];

  return (
    <SelectField
      id={id}
      label={label}
      value={value}
      onChange={e => onChange(e.target.value)}
    >
      {options.map(opt => (
        <option key={opt.value} value={opt.value}>{opt.label}</option>
      ))}
    </SelectField>
  );
}