"use client";

import { useEffect, useRef, useState } from 'react';
import { Avatar } from '@slacklineinternational/onsight/react';

type ProfileAvatarProps = {
  /** Shown when src fails to load. Without it, the initials show. */
  fallbackImage?: string;
  isSquare?: boolean;
  name: string;
  src?: string;
}

/** Picture that never shows as broken: it falls back to fallbackImage or the initials. */
export const ProfileAvatar = ({ fallbackImage, isSquare, name, src }: ProfileAvatarProps) => {
  const [failedSrc, setFailedSrc] = useState<string>();
  const ref = useRef<HTMLSpanElement>(null);
  // Based on src, not the displayed image, so showing the fallback keeps the wrapper.
  const canFallBack = !!src && src !== fallbackImage;

  // An image can fail before hydration, when there is no listener yet.
  useEffect(() => {
    const img = ref.current?.querySelector('img');
    if (!canFallBack || !img?.complete || img.naturalWidth !== 0) return;

    let isStale = false;
    // A valid SVG can have no intrinsic width; decode() only rejects a broken image.
    img.decode().catch(() => {
      if (!isStale) setFailedSrc(src);
    });

    return () => {
      isStale = true;
    };
  }, [src, canFallBack]);

  const imageSrc = canFallBack && failedSrc === src ? fallbackImage : src;
  const avatar = <Avatar decorative name={name} size="xlarge" square={isSquare} src={imageSrc} />;

  if (!canFallBack) return avatar;

  // Listen from a wrapper: the Avatar owns its <img> and may set its own handlers on it.
  return (
    <span className="contents" ref={ref} onErrorCapture={() => setFailedSrc(src)}>
      {avatar}
    </span>
  );
};
