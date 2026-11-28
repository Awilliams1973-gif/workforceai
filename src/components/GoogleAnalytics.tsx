import { useEffect } from 'react';
import { useAppStore } from '@/lib/store';

declare global {
  interface Window {
    dataLayer?: unknown[][];
    gtag?: (...args: unknown[]) => void;
  }
}

export default function GoogleAnalytics() {
  const view = useAppStore((state) => state.view);
  const isProductionHost = ['planetlion.com', 'www.planetlion.com'].includes(window.location.hostname);
  const measurementId = (import.meta.env.VITE_GA_MEASUREMENT_ID as string | undefined)
    || (isProductionHost ? 'G-JTEQZN0CS2' : undefined);

  useEffect(() => {
    if (!measurementId || !/^G-[A-Z0-9]+$/.test(measurementId)) return;

    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || ((...args: unknown[]) => window.dataLayer?.push(args));

    const scriptId = 'google-analytics-gtag';
    if (!document.getElementById(scriptId)) {
      const script = document.createElement('script');
      script.id = scriptId;
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
      document.head.appendChild(script);
      window.gtag('js', new Date());
      window.gtag('config', measurementId, { send_page_view: false });
    }

    const pagePath = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    window.gtag('event', 'page_view', {
      page_title: document.title,
      page_location: window.location.href,
      page_path: pagePath,
      app_view: view,
    });
  }, [measurementId, view]);

  return null;
}
