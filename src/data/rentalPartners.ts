/** External affiliate referrals; these are separate from live SuaveCars inventory. */
export interface ExternalRentalPartner {
  id: string;
  name: string;
  type: "external-affiliate";
  referralUrl: string;
  description: string;
}

export const RENTAL_PARTNERS = [
  {
    id: "great-value",
    name: "Great Value Car Rental",
    type: "external-affiliate",
    // Keep the referral URL literal so DCCX is never normalized or replaced.
    referralUrl: "https://greatvaluecarrental.com?rf=DCCX",
    description: "Explore rental options and complete your booking directly with Great Value Car Rental.",
  },
] as const satisfies readonly ExternalRentalPartner[];
