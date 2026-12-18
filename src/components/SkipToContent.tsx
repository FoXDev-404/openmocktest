'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { accessibilityCopy } from '@/lib/i18n';

const defaultTarget = 'main-content';

export function SkipToContent() {
  const pathname = usePathname();
  const [target, setTarget] = useState(defaultTarget);

  useEffect(() => {
    const main = document.querySelector('main');
    if (!main) return;
    if (!main.id) main.id = defaultTarget;
    if (!main.hasAttribute('tabindex')) main.tabIndex = -1;
    setTarget(main.id);
  }, [pathname]);

  return (
    <a
      href={`#${target}`}
      className="site-skip-link sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-lg focus:bg-white focus:px-4 focus:py-3 focus:font-bold focus:text-blue-800 focus:ring-2 focus:ring-blue-600"
      onClick={(event) => {
        const main = document.querySelector('main');
        if (!main) return;
        // Some routes replace their loading landmark after this link mounts.
        if (main.id === target && main.tabIndex === -1) return;
        event.preventDefault();
        if (!main.hasAttribute('tabindex')) main.tabIndex = -1;
        main.focus();
      }}
    >
      <span lang="en">{accessibilityCopy.en.skipToContent}</span>
      <span lang="hi">{accessibilityCopy.hi.skipToContent}</span>
    </a>
  );
}
