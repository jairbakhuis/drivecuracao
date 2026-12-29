// The requests sent during this visit. Kept in memory only, so they survive
// moving between pages but not a reload, and without any personal data.

export interface VisitRequest {
  reservationNumber: string;
  carName: string;
  rentalDays: number;
  total: number;
  currency: string;
}

let requests: readonly VisitRequest[] = [];

/** Remember a sent request; returns every request of this visit, oldest first. */
export function rememberRequest(request: VisitRequest): readonly VisitRequest[] {
  requests = [...requests, request];
  return requests;
}

/** One combined total per currency, in order of first appearance. */
export function totalsByCurrency(list: readonly VisitRequest[]): { currency: string; total: number }[] {
  const cents = new Map<string, number>();
  for (const { currency, total } of list) {
    cents.set(currency, (cents.get(currency) ?? 0) + Math.round(total * 100));
  }
  return [...cents].map(([currency, sum]) => ({ currency, total: sum / 100 }));
}
