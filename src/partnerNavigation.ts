export const RENTAL_PARTNERS_PATH = "/#rental-partners";
export const RENTAL_PARTNERS_HASH = "#rental-partners";

export function isRentalPartnersLocation(pathname: string, hash: string): boolean {
  return pathname === "/" && hash === RENTAL_PARTNERS_HASH;
}

export function getRentalPartnersScrollOptions(prefersReducedMotion: boolean): ScrollIntoViewOptions {
  return {
    behavior: prefersReducedMotion ? "auto" : "smooth",
    block: "start",
  };
}

export function scrollToRentalPartnersElements(
  section: Pick<HTMLElement, "scrollIntoView">,
  heading: Pick<HTMLElement, "focus"> | null,
  prefersReducedMotion: boolean,
): void {
  section.scrollIntoView(getRentalPartnersScrollOptions(prefersReducedMotion));
  heading?.focus({ preventScroll: true });
}

export function handleRepeatedRentalPartnersClick(
  pathname: string,
  hash: string,
  event: Pick<MouseEvent, "preventDefault">,
  scroll: () => boolean,
): boolean {
  if (!isRentalPartnersLocation(pathname, hash)) return false;
  event.preventDefault();
  scroll();
  return true;
}

export function scrollToRentalPartners(): boolean {
  const section = document.getElementById("rental-partners");
  if (!section) return false;

  const heading = document.getElementById("rental-partners-heading");
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  scrollToRentalPartnersElements(section, heading, prefersReducedMotion);
  return true;
}
