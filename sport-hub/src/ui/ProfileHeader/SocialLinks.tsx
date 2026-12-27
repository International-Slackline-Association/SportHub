import { networkFor, SocialIcon } from 'react-social-icons';
import { cn } from '@utils/cn';
import { extractDomain } from '@utils/strings';
import { isValidUrl, normalizeUrl } from '@utils/urls';
import styles from './styles.module.css';

const UNKNOWN_NETWORK = 'sharethis';

/** "Mia Noblet on instagram", or the domain for a site without its own icon. */
const linkLabel = (name: string, url: string) => {
  const network = networkFor(url);
  return `${name} on ${network === UNKNOWN_NETWORK ? extractDomain(url) : network}`;
};

type SocialLinksProps = {
  links?: string[] | null;
  /** Whose links they are, for the accessible names. */
  name: string;
};

export const SocialLinks = ({ links, name }: SocialLinksProps) => {
  const urls = [...new Set((links ?? []).filter(Boolean).filter(isValidUrl).map(normalizeUrl))];
  if (!urls.length) return null;

  return (
    <ul className={styles.social}>
      {urls.map((url) => (
        <li key={url}>
          <SocialIcon
            aria-label={linkLabel(name, url)}
            bgColor="transparent"
            className={cn(styles.icon, networkFor(url) === 'facebook' && styles.facebook)}
            fgColor="currentColor"
            rel="noopener noreferrer"
            style={{ height: '2.75rem', width: '2.75rem' }}
            target="_blank"
            url={url}
          />
        </li>
      ))}
    </ul>
  );
};
