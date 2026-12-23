import { Country } from '@ui/Badge';
import type { EventOrganizer, EventRecord } from '@lib/relational-types';
import { LabelValuePair } from '@ui/LabelValuePair';
import { StackedMediaCard } from '@ui/StackedMediaCard';
import { ProfileMediaLinks } from '@ui/ProfileMediaLinks';
import { countryDisplayName } from '@utils/countries';
import Image from 'next/image';
import styles from "./styles.module.css";
import { formatDateRange } from '@utils/dates';
import Link from 'next/link';
import { NameLink } from 'src/app/events/[eventId]/components/ContestAbout';
import { extractDomain } from '@utils/strings';

const linkClassName = 'text-link hover:text-link-hover hover:underline font-medium';
const missingImageSrc = '/static/images/missing-event-image.svg';

// Duplicate from YouTubePreviewTextField for server
export function extractYouTubeId(url: string): string | null {
  if (!url) return null;

  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/)([^&\n?#]+)/,
    /(?:youtu\.be\/)([^&\n?#]+)/,
    /youtube\.com\/embed\/([^&\n?#]+)/,
    /youtube\.com\/v\/([^&\n?#]+)/,
  ];

  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match && match[1]) {
      return match[1];
    }
  }

  return null;
}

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

export const EventDetailsCard = ({ event }: EventDetailsCardProps) => {
	const {
		startDate,
		endDate,
		city,
		country,
		name,
		website,
		links,
		profileUrl,
		thumbnailUrl,
		verified,
		organizers,
	} = event;

	const countryName = countryDisplayName(country);
   	const youtubeId = extractYouTubeId(thumbnailUrl || '');
	const dateRange = formatDateRange(new Date(startDate), new Date(endDate));

    const mainOrganizer = organizers?.find((o: EventOrganizer) => o.role === 'organizer');
    const coorganizers = organizers?.filter((o: EventOrganizer) => o.role === 'co-organizer');

	return (
    <StackedMediaCard
		className={styles.eventDetailsCard}
      	media={<ProfileMediaLinks name={name || ""} profileImage={profileUrl || missingImageSrc} isSquare links={links} />}
      	desktopDirection="horizontal"
		mobileDirection="vertical"
    >
			<div className="flex flex-row">
				<div className="grid grid-flow-row grid-cols-2 gap-4 p-4 text-left">
					<div className="flex flex-col gap-2 col-span-full">
						{/* {verified ? <Role variant="ISA_VERIFIED" /> : <Badge color="neutral">Unverified</Badge>} */}
						<h2>{name}</h2>
					</div>
					<LabelValuePair label="Date(s)" value={dateRange} />
					<LabelValuePair
						label="Location"
						value={<Country countryCode={country || "N/A"} label={[city, countryName].filter(Boolean).join(', ')} />}
					/>
					{mainOrganizer && <LabelValuePair label="Organizer" value={<NameLink {...mainOrganizer} />} />}
					{coorganizers && coorganizers?.length > 0 && (
						<LabelValuePair
							label="Co-Organizers"
							value={(
								<div className="flex flex-row gap-2">
									{coorganizers?.map((user: EventOrganizer) => <NameLink {...user} />)}
								</div>
							)}
						/>
					)}
					<LabelValuePair
						label="Website"
						value={
							website ? (
								<Link className={linkClassName} href={website || ""}>
									{extractDomain(website)}
								</Link>
							) : "None"
						} 
					/>
				</div>
				{!!youtubeId &&
					<Image
						alt="YouTube video thumbnail"
						width={444}
						height={250}
						src={`https://img.youtube.com/vi/${youtubeId}/maxresdefault.jpg`}
					/>
				}
			</div>
    </StackedMediaCard>
	);
};
