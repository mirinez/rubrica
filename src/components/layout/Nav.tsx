'use client';

import Link, { useLinkStatus } from 'next/link';
import { usePathname } from 'next/navigation';
import { Icon, type IconName } from '@/components/ui/Icon';

type NavLink = { href: string; text: string; icon: IconName; count?: number };

/** Highlights the link as soon as it is clicked, without waiting for the page. */
function Pending() {
  return useLinkStatus().pending ? <i className="going" /> : null;
}

export function Nav({ toReview, toSign }: { toReview: number; toSign: number }) {
  const path = usePathname();
  const groups: { name: string; links: NavLink[] }[] = [
    {
      name: 'WORK',
      links: [
        { href: '/invoices', text: 'Overview', icon: 'view', count: toReview },
        { href: '/sign-offs', text: 'My sign-offs', icon: 'sign', count: toSign },
        { href: '/suppliers', text: 'Suppliers', icon: 'shop' },
      ],
    },
    {
      name: 'RULES',
      links: [{ href: '/rules', text: 'Supplier invoices', icon: 'policy' }],
    },
    {
      name: 'RECORDS',
      links: [
        { href: '/help', text: 'How it works', icon: 'help' },
        { href: '/audit', text: 'Audit log', icon: 'history' },
      ],
    },
  ];
  return (
    <nav aria-label="Main">
      {groups.map(({ name, links }) => (
        <div key={name}>
          <small>{name}</small>
          {links.map(({ href, text, icon, count }) => (
            <Link key={href} href={href} aria-current={path.startsWith(href) ? 'page' : undefined}>
              <Pending />
              <Icon name={icon} size={17} stroke={1.4} />
              <span>{text}</span>
              {count ? <span className="count num">{count}</span> : null}
            </Link>
          ))}
        </div>
      ))}
    </nav>
  );
}
