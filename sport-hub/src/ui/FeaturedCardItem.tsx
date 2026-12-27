'use client';

import type { PropsWithChildren } from 'react';

/**
 * Slot in a FeaturedCardGrid. Browsers don't scroll a partly visible card into
 * view on focus, so in the phone scroller a keyboard user could lose it.
 */
export function FeaturedCardItem({ children, className }: PropsWithChildren<{ className?: string }>) {
  return (
    <div
      className={className}
      onFocus={event => {
        const isKeyboardFocus = event.target.matches(':focus-visible');
        if (isKeyboardFocus) event.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }}
    >
      {children}
    </div>
  );
}
