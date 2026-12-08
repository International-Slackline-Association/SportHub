import Link from 'next/link';
import { Badge, Button, type BadgeCategoryColor, type BadgeStatusColor } from '@slacklineinternational/onsight/react';
import Image from 'next/image';
import { Discipline } from '@ui/Badge';
import { LocationIcon, CalendarIcon } from '@ui/Icons';
import styles from './styles.module.css';
import { countryDisplayName } from '@utils/countries';
import { ContestRecord } from '@lib/relational-types';
import StackedMediaCard from '@ui/StackedMediaCard';
import { cn } from '@utils/cn';
import { formatDateRange } from '@utils/dates';

interface FeaturedContestCardProps {
  contest: ContestRecord;
}

const StatusBadgeColors: Record<string, BadgeCategoryColor | BadgeStatusColor> = {
  UPCOMING: "info",
  LIVE: "danger",
  RECENT: "neutral",
};

/**
 * FeaturedContestCard component using generic Card component
 * Mobile-first: Stacked on mobile, card layout on desktop
 */
const FeaturedContestCard = ({ contest }: FeaturedContestCardProps) => {
  const {
    eventId,
    eventName,
    startDate,
    endDate,
    country,
    city,
    discipline,
    thumbnailUrl,
    gender,
  } = contest;

  const startDateObj = new Date(startDate);
  const endDateObj = new Date(endDate || startDate);

  // TODO: Pull from API data when present
  const isUpcoming = startDateObj > new Date();
  const isLive = startDateObj <= new Date() && endDateObj >= new Date();

  let status = "RECENT";
  if (isUpcoming) {
    status = "UPCOMING";
  } else if (isLive) {
    status = "LIVE";
  }

  const href = `/events/${eventId}`;

  return (
    <StackedMediaCard
      media={thumbnailUrl && (
        <div className={styles.imageWrapper}>
          <Image
            alt={eventName ?? ''}
            fill
            src={thumbnailUrl}
            style={{ objectFit: 'contain' }}
          />
        </div>
      )}
      mobileDirection="vertical"
      padding="p-0"
    >
      <div className={cn(styles.content, 'px-4')}>
        <div className={styles.titleRow}>
          <h3 className={styles.name}>{eventName}</h3>
          <Badge color={StatusBadgeColors[status]}>
            {status}
          </Badge>
        </div>
        <div className={styles.metaItem}>
          <LocationIcon size={14} />
          <span>{city}, {countryDisplayName(country ?? '')}</span>
        </div>
        <div className={styles.metaItem}>
          <CalendarIcon size={14} />
          <span>{formatDateRange(startDateObj, endDateObj)}</span>
        </div>
        <div className={styles.statsRow}>
          <Discipline variant={discipline} gender={gender} />
        </div>
        <Button
          as={Link}
          variant={isUpcoming ? 'primary' : 'neutral'}
          href={href}
        >
          {isUpcoming ? 'Register Now' : 'View Results'}
        </Button>
      </div>
    </StackedMediaCard>
  );
};

export default FeaturedContestCard;
