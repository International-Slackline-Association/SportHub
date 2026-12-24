'use client';
import Link from 'next/link';

import { AthleteRanking } from "@lib/data-services";
import { FeaturedCardGrid } from '@ui/FeaturedCardGrid';
import { Discipline } from '@ui/Badge';
import { Card } from '@ui/Card';
import { FlagIcon } from '@ui/CountryFlag';
import sectionStyles from '@ui/featuredSections.module.css';
import { countryDisplayName, getCountry } from '@utils/countries';
import { Alert, EmptyState, Spinner } from '@slacklineinternational/onsight/react';
import { useQuery } from "@tanstack/react-query";
import { AthleteAvatar } from './AthleteAvatar';
import styles from './styles.module.css';

export interface FeaturedAthleteCardProps {
  athlete: AthleteRanking;
}

/**
 * The name links to the profile and its link covers the whole card, so the
 * card has a single tap target.
 */
export const FeaturedAthleteCard = ({ athlete }: FeaturedAthleteCardProps) => {
  const { country, disciplines, fullName, name, profileImage, surname, userId } = athlete;

  const displayName = fullName || [name, surname].filter(Boolean).join(' ');
  // Profiles without a country are stored as "-"
  const hasKnownCountry = Boolean(getCountry(country));

  return (
    <div className={styles.container}>
      <Card
        className={styles.card}
        footer={disciplines.length > 0 && disciplines.map((discipline) => (
          <Discipline key={discipline} linked={false} variant={discipline} />
        ))}
        href={`/athlete/${userId}`}
        linkAs={Link}
        media={<AthleteAvatar name={displayName} src={profileImage} />}
        meta={hasKnownCountry && (
          <span className={styles.country}>
            <span aria-hidden="true" className={styles.flag}>
              <FlagIcon country={country} height={16} width={16} />
            </span>
            {countryDisplayName(country)}
          </span>
        )}
        title={displayName}
      />
    </div>
  );
};

export const FeaturedAthleteSection = ({
  discipline,
  season,
  gender,
}: {
  discipline: Discipline;
  season: string;
  gender: Gender;
}) => {
  const { data: athletes, error, isError, isLoading, isSuccess } = useQuery({
    queryKey: ['featured-athletes', discipline, season, gender],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (discipline === 'TRICKLINE') {
        params.set("discipline", 'TRICKLINE_AERIAL');
      } else {
        params.set("discipline", discipline);
      }
      params.set('season', season);
      params.set('gender', gender);
      const url = `/api/athlete/featured?${params.toString()}`;
      const res = await fetch(url);
      const resObj = await res.json();

      if ("error" in resObj) {
        throw new Error(`Failed to fetch featured athletes: ${resObj.error}`);
      }

      return resObj;
    },
  });

  return (
    <section className={sectionStyles.section}>
      <h2 className={sectionStyles.sectionTitle}>
        Featured Athletes {isLoading && <Spinner size="small" label="Loading featured athletes" className="ml-4" />}
      </h2>
      {isError && (
        <Alert variant="danger">{error?.message}</Alert>
      )}
      {isSuccess && !athletes.length && (
        <EmptyState title="No featured athletes" plain>
          No athletes match this season and category.
        </EmptyState>
      )}
      {isSuccess && athletes.length && (
        <FeaturedCardGrid>
          {athletes?.map((athlete: AthleteRanking) => (
            <FeaturedAthleteCard key={athlete.userId} athlete={athlete} />
          ))}
        </FeaturedCardGrid>
      )}
    </section>
  );
};

export default FeaturedAthleteCard;
