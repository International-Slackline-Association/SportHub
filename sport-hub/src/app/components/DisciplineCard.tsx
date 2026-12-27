import Link from 'next/link';
import { Button } from '@slacklineinternational/onsight/react';
import { Card } from '@ui/Card';
import { DISCIPLINE_DATA } from '@utils/consts';
import styles from './DisciplineCard.module.css';

interface DisciplineCardProps {
  discipline: Discipline;
  onMouseEnter?: React.MouseEventHandler<HTMLElement>;
}

const GENDERS = [
  { label: 'Men', value: 'MEN' },
  { label: 'Women', value: 'WOMEN' },
];

/**
 * The card itself is not a link, because it leads to two rankings: the men's
 * and the women's.
 */
const DisciplineCard = ({ discipline, onMouseEnter }: DisciplineCardProps) => {
  const { name, description, Icon } = DISCIPLINE_DATA[discipline];

  return (
    <Card
      className={styles.card}
      footer={GENDERS.map(({ label, value }) => (
        <Button
          as={Link}
          aria-label={`${label}, ${name} rankings`}
          href={`/rankings?discipline=${discipline}&gender=${value}`}
          key={value}
          size="small"
          variant="secondary"
        >
          {label}
        </Button>
      ))}
      media={<span aria-hidden="true" className={styles.icon}><Icon /></span>}
      mediaFit="natural"
      meta={description}
      onMouseEnter={onMouseEnter}
      title={name}
    />
  );
};

export default DisciplineCard;
