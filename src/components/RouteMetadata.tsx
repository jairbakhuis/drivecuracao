import { useEffect } from "react";
import { useLocation } from "react-router-dom";

const ROUTE_METADATA_SELECTOR = 'meta[name], meta[property], link[rel="canonical"], link[rel="alternate"]';

/** Sync the document head with the route-specific static shell on SPA navigation. */
export default function RouteMetadata() {
  const { pathname } = useLocation();

  useEffect(() => {
    const controller = new AbortController();
    const routePath = pathname === "/" ? "/" : `/${pathname.split("/").filter(Boolean).join("/")}/`;
    const canonicalUrl = `https://drivecuracao.com${routePath}`;

    async function syncRouteMetadata() {
      try {
        const response = await fetch(routePath, {
          headers: { Accept: "text/html" },
          signal: controller.signal,
        });
        if (!response.ok) return;

        const html = await response.text();
        if (controller.signal.aborted) return;

        const routeDocument = new DOMParser().parseFromString(html, "text/html");
        const routeCanonical = routeDocument.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href;
        if (!routeDocument.title || routeCanonical !== canonicalUrl) return;

        document.title = routeDocument.title;
        document.documentElement.lang = routeDocument.documentElement.lang || "en";

        // Copy route-owned tags, including robots, so noindex routes stay noindex after SPA navigation.
        document.head.querySelectorAll<HTMLElement>(ROUTE_METADATA_SELECTOR).forEach((element) => element.remove());
        routeDocument.head.querySelectorAll(ROUTE_METADATA_SELECTOR).forEach((element) => {
          document.head.appendChild(element.cloneNode(true));
        });
      } catch {
        // A failed or superseded metadata fetch should not block page navigation.
      }
    }

    void syncRouteMetadata();
    return () => controller.abort();
  }, [pathname]);

  return null;
}
