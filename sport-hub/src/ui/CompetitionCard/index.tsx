import Link from 'next/link';
import { Badge, type BadgeCategoryColor, type BadgeStatusColor } from '@slacklineinternational/onsight/react';
import type { ContestRecord } from '@lib/relational-types';
import { Discipline } from '@ui/Badge';
import { Card } from '@ui/Card';
import { FlagIcon } from '@ui/CountryFlag';
import { FeaturedCardGrid } from '@ui/FeaturedCardGrid';
import { CalendarIcon, LocationIcon } from '@ui/Icons';
import sectionStyles from '@ui/featuredSections.module.css';
import { getCompetitionImages, getCompetitionStatus, type CompetitionStatus } from '@utils/competitions';
import { countryDisplayName, getCountry } from '@utils/countries';
import { formatDateRange } from '@utils/dates';
import { CompetitionImage } from './CompetitionImage';
import styles from './styles.module.css';

const statusBadges: Record<CompetitionStatus, { color: BadgeCategoryColor | BadgeStatusColor; label: string }> = {
  UPCOMING: { color: 'info', label: 'Upcoming' },
  LIVE: { color: 'danger', label: 'Live' },
  RECENT: { color: 'neutral', label: 'Recent' },
};

export interface CompetitionCardProps {
  contest: ContestRecord;
}

/**
 * The name links to the event and its link covers the whole card. The
 * discipline badge keeps its own link to the rankings.
 */
export const CompetitionCard = ({ contest }: CompetitionCardProps) => {
  const { city, country, discipline, endDate, eventId, eventName, gender, startDate } = contest;

  const hasFlag = country && getCountry(country);
  const place = [city, countryDisplayName(country)].filter(Boolean).join(', ');
  const hasDates = !Number.isNaN(Date.parse(startDate)) && !Number.isNaN(Date.parse(endDate || startDate));
  const status = hasDates ? statusBadges[getCompetitionStatus(startDate, endDate)] : undefined;

  return (
    <Card
      className={styles.card}
      footer={
        <>
          {status && <Badge color={status.color}>{status.label}</Badge>}
          <Discipline variant={discipline} gender={gender} />
        </>
      }
      href={`/events/${eventId}`}
      linkAs={Link}
      media={<CompetitionImage sources={getCompetitionImages(contest)} />}
      meta={
        <span className={styles.details}>
          {place && (
            <span className={styles.detail}>
              <span aria-hidden="true" className={styles.icon}>
                {hasFlag ? <FlagIcon country={country} height={16} width={16} /> : <LocationIcon size={16} />}
              </span>
              <span className={styles.text}>{place}</span>
            </span>
          )}
          {hasDates && (
            <span className={styles.detail}>
              <span aria-hidden="true" className={styles.icon}>
                <CalendarIcon size={16} />
              </span>
              <span className={styles.text}>{formatDateRange(new Date(startDate), new Date(endDate || startDate))}</span>
            </span>
          )}
        </span>
      }
      title={eventName || 'Unnamed competition'}
    />
  );
};

interface FeaturedCompetitionsSectionProps {
  contests: ContestRecord[];
  subtitle?: string;
}

export const FeaturedCompetitionsSection = ({ contests, subtitle }: FeaturedCompetitionsSectionProps) => {
  if (contests.length === 0) return null;

  return (
    <section className={sectionStyles.section}>
      <div className={sectionStyles.sectionHeader}>
        <h2 className={sectionStyles.sectionTitle}>Featured Competitions</h2>
        {subtitle && <p className={sectionStyles.sectionSubtitle}>{subtitle}</p>}
      </div>
      {/* Fixed width on phones: a minimum alone lets a long name widen its card */}
      <FeaturedCardGrid itemMinWidth="w-72">
        {contests.map(contest => (
          <CompetitionCard
            contest={contest}
            key={contest.contestId || `${contest.eventId}-${contest.discipline}-${contest.gender}`}
          />
        ))}
      </FeaturedCardGrid>
    </section>
  );
};
