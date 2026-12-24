'use client';

import { useEffect, useRef, useState } from 'react';
import { Avatar } from '@slacklineinternational/onsight/react';

interface AthleteAvatarProps {
  name: string;
  src?: string;
}

/** Athlete photo that shows the initials when there is no photo or it fails to load. */
export const AthleteAvatar = ({ name, src }: AthleteAvatarProps) => {
  const [failedSrc, setFailedSrc] = useState<string>();
  const ref = useRef<HTMLSpanElement>(null);

  // A photo can fail before hydration, when there is no error listener yet.
  useEffect(() => {
    const img = ref.current?.querySelector('img');
    const failedBeforeHydration = img?.complete && img.naturalWidth === 0;
    if (failedBeforeHydration) setFailedSrc(src);
  }, [src]);

  return (
    <span className="contents" onErrorCapture={() => setFailedSrc(src)} ref={ref}>
      <Avatar decorative name={name} size="large" src={failedSrc === src ? undefined : src} />
    </span>
  );
};
