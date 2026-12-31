import { Badge } from '@slacklineinternational/onsight/react';
import { Discipline, Role } from '@ui/Badge';
import { Place, placeLabel, ProfileHeader, type ProfileHeaderProps } from '@ui/ProfileHeader';
import { CERTIFICATION_LABELS, type Certification } from '@lib/certifications';
import { UserProfileRecord } from '@lib/relational-types';

type AthleteProfileCardProps = UserProfileRecord & Pick<ProfileHeaderProps, 'titleAs'> & {
  certifications?: Certification[];
  disciplines?: Discipline[];
}

const ageFromBirthdate = (birthdate?: string) => {
  const birth = new Date(birthdate || '');
  if (Number.isNaN(birth.getTime())) return undefined;

  const now = new Date();
  const monthDiff = now.getMonth() - birth.getMonth();
  const isBeforeBirthday = monthDiff < 0 || (monthDiff === 0 && now.getDate() < birth.getDate());
  return now.getFullYear() - birth.getFullYear() - (isBeforeBirthday ? 1 : 0);
};

/** Header of an athlete page, also used on the duplicate accounts page. */
export const AthleteProfileCard = ({ certifications, disciplines, titleAs, ...athleteProfile }: AthleteProfileCardProps) => {
  const { birthdate, city, country, gender, links, name, profileUrl, surname, thumbnailUrl, userSubTypes } = athleteProfile;

  const roles = userSubTypes?.map((t: string) => t.toUpperCase()) || ['ATHLETE'];

  return (
    <ProfileHeader
      badges={roles.length > 0 && roles.map((role) => <Role key={role} variant={role as Role} />)}
      details={[
        { label: 'Age', value: ageFromBirthdate(birthdate) },
        { label: 'From', value: placeLabel({ city, country }) && <Place city={city} country={country} /> },
        {
          isWide: true,
          label: disciplines?.length === 1 ? 'Discipline' : 'Disciplines',
          value: !!disciplines?.length && (
            <ul className="flex flex-wrap gap-2">
              {disciplines.map((discipline) => (
                <li key={discipline}><Discipline gender={gender} variant={discipline} /></li>
              ))}
            </ul>
          ),
        },
        {
          hasOwnRow: true,
          label: certifications?.length === 1 ? 'Certification' : 'Certifications',
          value: !!certifications?.length && (
            <ul className="flex flex-wrap gap-2">
              {certifications.map((certification) => (
                <li key={certification}><Badge variant="outline">{CERTIFICATION_LABELS[certification]}</Badge></li>
              ))}
            </ul>
          ),
        },
      ]}
      image={profileUrl || thumbnailUrl}
      links={links}
      name={[name, surname].filter(Boolean).join(' ')}
      titleAs={titleAs}
    />
  );
};
