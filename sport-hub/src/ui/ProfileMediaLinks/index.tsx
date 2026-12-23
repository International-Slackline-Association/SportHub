import { Avatar } from '@slacklineinternational/onsight/react';
import { cn } from '@utils/cn';
import ClipBoardButton from './ClipboardButton';
import { SocialIcon } from 'react-social-icons';

type ProfileMediaLinksProps = {
  isSquare?: boolean;
  links?: string[];
  /** Name the avatar takes its initials from when there is no image. */
  name: string;
  profileImage?: string;
  /** Link the Copy Link button copies (path or absolute URL). Defaults to the current page. */
  shareUrl?: string;
}

export const ProfileMediaLinks = ({
  isSquare,
  name,
  profileImage,
  links,
  shareUrl
}: ProfileMediaLinksProps) => {
  return (
    <div className={cn("flex flex-col", "items-center", "gap-4")}>
      <Avatar
        decorative
        name={name}
        size="xlarge"
        square={isSquare}
        src={profileImage}
      />
      <div className="flex flex-row">
        {links?.map((link, index) => {
          const formattedLink = link.startsWith('http') ? link : `https://${link}`;
          return (
            <SocialIcon
              bgColor="transparent"
              fgColor="var(--isa-color-text-default)"
              key={index}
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
