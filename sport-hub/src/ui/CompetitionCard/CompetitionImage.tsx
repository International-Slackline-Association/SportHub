'use client';

import { useState } from 'react';
import Image from 'next/image';
import styles from './styles.module.css';

const missingImageSrc = '/static/images/missing-event-image.svg';

interface CompetitionImageProps {
  /** Pictures to try in order. The placeholder shows when none of them loads. */
  sources: string[];
}

/** Decorative: the card title next to it already names the competition. */
export const CompetitionImage = ({ sources }: CompetitionImageProps) => {
  const [failedSources, setFailedSources] = useState<string[]>([]);
  const src = sources.find(source => !failedSources.includes(source));

  if (!src) {
    return <Image alt="" className={styles.placeholder} fill src={missingImageSrc} unoptimized />;
  }

  return (
    <Image
      alt=""
      fill
      key={src}
      onError={() => setFailedSources(failed => [...failed, src])}
      sizes="(min-width: 40rem) 33vw, 18rem"
      src={src}
    />
  );
};
