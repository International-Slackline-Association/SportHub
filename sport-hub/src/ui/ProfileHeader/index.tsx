import type { ReactNode } from 'react';
import { cn } from '@utils/cn';
import { ProfileAvatar } from './ProfileAvatar';
import { SocialLinks } from './SocialLinks';
import styles from './styles.module.css';

export { Place, placeLabel } from './Place';

export type ProfileDetail = {
  /** Starts a new row and fills it, at every width. */
  hasOwnRow?: boolean;
  label: string;
  /** The detail is left out when this is empty. */
  value: ReactNode;
  /** Takes the full width on phones, for long values. */
  isWide?: boolean;
};

export type ProfileHeaderProps = {
  /** Badges above the name, such as an athlete's roles. */
  badges?: ReactNode;
  details?: ProfileDetail[];
  /** Picture shown when there is none or it fails to load. Without it, the initials show. */
  fallbackImage?: string;
  image?: string;
  /** Square picture for events, round for people. */
  isSquare?: boolean;
  /** Social media links, shown as icons. */
  links?: string[];
  name: string;
  /** Use "h2" when the page already has its own title. */
  titleAs?: 'h1' | 'h2';
};

const hasValue = ({ value }: ProfileDetail) => value !== undefined && value !== null && value !== '' && value !== false;

/**
 * Top of an event or athlete page: the name on a green band, with the picture
 * overlapping it and the details below. The layout follows the header's own
 * width, so it also works in a narrow column.
 */
export const ProfileHeader = ({
  badges,
  details = [],
  fallbackImage,
  image,
  isSquare,
  links,
  name,
  titleAs: Title = 'h1',
}: ProfileHeaderProps) => {
  const shownDetails = details.filter(hasValue);

  return (
    <header className={styles.header}>
      <div className={styles.panel}>
        <div aria-hidden="true" className={styles.band} />
        <div className={cn(styles.picture, isSquare && styles.square)}>
          <ProfileAvatar fallbackImage={fallbackImage} isSquare={isSquare} name={name} src={image || fallbackImage} />
        </div>
        <div className={styles.identity}>
          {badges && <div className={styles.badges}>{badges}</div>}
          <Title className={styles.name}>{name}</Title>
        </div>
        <SocialLinks links={links} name={name} />
        {shownDetails.length > 0 && (
          <dl className={styles.details}>
            {shownDetails.map(({ hasOwnRow, isWide, label, value }) => (
              <div className={cn(isWide && styles.wide, hasOwnRow && styles.ownRow)} key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </header>
  );
};
