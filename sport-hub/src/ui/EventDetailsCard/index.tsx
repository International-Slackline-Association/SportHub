import type { EventOrganizer, EventRecord } from '@lib/relational-types';
import { Place, placeLabel, ProfileHeader } from '@ui/ProfileHeader';
import { formatDateRange } from '@utils/dates';
import { extractDomain } from '@utils/strings';
import { isValidUrl, normalizeUrl, youtubeUrlFromLink } from '@utils/urls';
import { NameLink } from 'src/app/events/[eventId]/components/ContestAbout';

const linkClassName = 'text-link hover:text-link-hover';
const missingImageSrc = '/static/images/missing-event-image.svg';

type EventLike = Partial<EventRecord> & {
  startDate: string;
  endDate: string;
  website?: string;
  links?: string[];
  // Admin form shape uses different property names
  city?: string;
  country?: string;
  name?: string;
  discipline?: string | string[];
  prize?: string | number;
  // Admin form shape uses disciplines array and may not have participants yet
  disciplines?: string[];
  athletes?: Array<unknown>;
  verified?: boolean;
  gender?: string;
  profileUrl?: string;
  thumbnailUrl?: string;
  organizers?: EventOrganizer[];
};

type EventDetailsCardProps = {
  event: EventLike;
};

/** Single day when the end date is missing, nothing when the start date is. */
const formatDates = (startDate?: string, endDate?: string) => {
  const start = new Date(startDate || '');
  const end = new Date(endDate || '');
  if (Number.isNaN(start.getTime())) return undefined;
  return formatDateRange(start, Number.isNaN(end.getTime()) ? start : end);
};

const ExternalLink = ({ children, href }: { children: string; href: string }) => (
  <a className={linkClassName} href={href} rel="noopener noreferrer" target="_blank">
    {children}
  </a>
);

/** Header of an event page. */
export const EventDetailsCard = ({ event }: EventDetailsCardProps) => {
  const {
    city,
    country,
    endDate,
    links,
    name = '',
    organizers,
    profileUrl,
    startDate,
    thumbnailUrl,
    website,
  } = event;

  const namedOrganizers = organizers?.filter((o) => o.name || o.pendingUser) ?? [];
  const mainOrganizer = namedOrganizers.find((o) => o.role === 'organizer');
  const coOrganizers = namedOrganizers.filter((o) => o.role === 'co-organizer');
  const websiteUrl = website && isValidUrl(website) ? normalizeUrl(website) : undefined;
  // The form stores the event's YouTube video as its thumbnail
  const videoUrl = youtubeUrlFromLink(thumbnailUrl || '');

  return (
    <ProfileHeader
      details={[
        { label: 'Dates', value: formatDates(startDate, endDate) },
        { label: 'Location', value: placeLabel({ city, country }) && <Place city={city} country={country} /> },
        { label: 'Organizer', value: mainOrganizer && <NameLink {...mainOrganizer} /> },
        {
          label: coOrganizers.length === 1 ? 'Co-organizer' : 'Co-organizers',
          value: coOrganizers.length > 0 && (
            <ul className="flex flex-wrap gap-x-4 gap-y-5">
              {coOrganizers.map((user, index) => (
                <li key={user.userId || index}><NameLink {...user} /></li>
              ))}
            </ul>
          ),
        },
        { label: 'Website', value: websiteUrl && <ExternalLink href={websiteUrl}>{extractDomain(websiteUrl)}</ExternalLink> },
        { label: 'Video', value: videoUrl && <ExternalLink href={videoUrl}>YouTube</ExternalLink> },
      ]}
      fallbackImage={missingImageSrc}
      image={profileUrl}
      isSquare
      links={links}
      name={name}
    />
  );
};
