import { SelectField } from '@slacklineinternational/onsight/react';
import { CURRENT_YEAR } from '@utils/season';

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
  const options = [
    { value: 'LAST_3_YEARS', label: 'Last 3 Years' },
    ...Array.from({ length: CURRENT_YEAR - FIRST_COMP_YEAR + 1 }, (_, i) => {
      const y = String(CURRENT_YEAR - i);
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