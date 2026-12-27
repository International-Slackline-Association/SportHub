import { cn } from '@utils/cn';
import ClipBoardButton from './ClipboardButton';
import { ProfileAvatar } from './ProfileAvatar';
import { SocialIcon } from 'react-social-icons';
import { socialNetworkFromUrl } from '@utils/socialLinks';
import { normalizeUrl } from '@utils/urls';

type ProfileMediaLinksProps = {
  /** Image shown when profileImage fails to load. */
  fallbackImage?: string;
  isSquare?: boolean;
  links?: string[];
  /** Name the avatar takes its initials from when there is no image. */
  name: string;
  profileImage?: string;
  /** Link the Copy Link button copies (path or absolute URL). Defaults to the current page. */
  shareUrl?: string;
}

export const ProfileMediaLinks = ({
  fallbackImage,
  isSquare,
  name,
  profileImage,
  links,
  shareUrl
}: ProfileMediaLinksProps) => {
  return (
    <div className={cn("flex flex-col", "items-center", "gap-4")}>
      <ProfileAvatar fallbackImage={fallbackImage} isSquare={isSquare} name={name} src={profileImage} />
      <div className="flex flex-row">
        {links?.map((link, index) => {
          const formattedLink = normalizeUrl(link);
          return (
            <SocialIcon
              bgColor="transparent"
              fgColor="var(--isa-color-text-default)"
              key={index}
              network={socialNetworkFromUrl(formattedLink)}
              target="_blank"
              url={formattedLink}
            />
          );
        })}
      </div>
      <ClipBoardButton url={shareUrl}>Copy Link</ClipBoardButton>
    </div>
  );
};
