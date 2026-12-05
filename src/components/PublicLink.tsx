import type { AnchorHTMLAttributes, MouseEvent } from 'react';
import { infoViewPaths, useAppStore } from '@/lib/store';
import type { View } from '@/lib/types';

type PublicView = Extract<View, 'home' | 'about' | 'privacy' | 'terms' | 'refund' | 'contact' | 'vs-rosie' | 'vs-answering-service' | 'changelog'>;

export default function PublicLink({ view, children, ...props }: AnchorHTMLAttributes<HTMLAnchorElement> & { view: PublicView }) {
  const setView = useAppStore((state) => state.setView);
  const href = view === 'home' ? '/' : infoViewPaths[view];

  function navigate(event: MouseEvent<HTMLAnchorElement>) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || props.target) return;
    event.preventDefault();
    setView(view);
  }

  return <a {...props} href={href} onClick={navigate}>{children}</a>;
}
