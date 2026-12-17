import Link from 'next/link';
import { ContestRecord } from "@lib/relational-types";
import Image from 'next/image';
import { FeaturedCardGrid } from '@ui/FeaturedCardGrid';
import { Discipline } from '@ui/Badge';
import { CountryFlag } from '@ui/CountryFlag';
import { StackedMediaCard } from '@ui/StackedMediaCard';
import sectionStyles from '@ui/featuredSections.module.css';
import { Button } from '@slacklineinternational/onsight/react';
import styles from '../../app/components/styles.module.css';
export interface FeaturedEventCardProps {
  event: ContestRecord;
}

export const FeaturedEventCard = ({ event }: FeaturedEventCardProps) => {
  const {
    country,
    eventId,
    discipline,
    eventName,
    thumbnailUrl,
    gender,
  } = event;
  const href = `/events/${eventId}`;
  return (
    <StackedMediaCard
      className="p-4"
      media={
        <div className={styles.imageWrapper}>
          <Image
            alt={eventName ?? ''}
            fill
            src={thumbnailUrl || ''}
            style={{ objectFit: 'contain' }}
          />
        </div>
      }
    >
      <div className="stack gap-2 items-center">
        <h3>{eventName}</h3>
        {country && (
          <CountryFlag country={country} size={16} />
        )}
        <Discipline variant={discipline} gender={gender} key={discipline} />
        <Button
          as={Link}
          variant="secondary"
          href={href}
        >
          View Competition
        </Button>
      </div>
    </StackedMediaCard>
  );
};

export const FeaturedEventSection = ({ events }: { events: ContestRecord[] }) => {
  if (events.length === 0) return null;

  return (
    <section className={sectionStyles.section}>
      <h2 className={sectionStyles.sectionTitle}>Featured Competitions</h2>
      <FeaturedCardGrid>
        {events.map(event => (
          <FeaturedEventCard key={event.contestId || `${event.eventId}-${event.discipline}-${event.gender}`} event={event} />
        ))}
      </FeaturedCardGrid>
    </section>
  );
};

export default FeaturedEventCard;
