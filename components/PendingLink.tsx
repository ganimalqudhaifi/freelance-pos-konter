'use client';

import Link, { useLinkStatus } from 'next/link';
import { Loader2 } from 'lucide-react';
import type { ComponentProps } from 'react';

function PendingIcon() {
  const { pending } = useLinkStatus();
  return pending ? <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden /> : null;
}

export default function PendingLink({ children, ...props }: ComponentProps<typeof Link>) {
  return (
    <Link {...props}>
      {children}
      <PendingIcon />
    </Link>
  );
}
