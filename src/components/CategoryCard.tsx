import { useId, useState } from "react";
import { CategoryOffer, Specs, DisplayCurrency, displayPrice, CardRating, OfferTier, OfferInsuranceOption, offerTier, luggageLabel, extraPricing } from "../api";
import CategoryImage from "./CategoryImage";

function Spec({ icon, label }: { icon: JSX.Element; label: string }) {
  return <span className="spec">{icon}{label}</span>;
}

const S = { width: 15, height: 15, fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };

const IconSeat = () => <svg viewBox="0 0 24 24" {...S}><path d="M4 9a2 2 0 0 1 2-2h1a2 2 0 0 1 2 2v3h6V6a2 2 0 0 1 2-2 2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H8l-4-4z" /></svg>;
const IconBag = () => <svg viewBox="0 0 24 24" {...S}><rect x="5" y="8" width="14" height="11" rx="2" /><path d="M9 8V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2" /></svg>;
const IconGear = () => <svg viewBox="0 0 24 24" {...S}><path d="M6 5v14M6 9h6a2 2 0 0 1 2 2v0M18 5v14" /><circle cx="6" cy="5" r="1.6" /><circle cx="18" cy="5" r="1.6" /><circle cx="6" cy="19" r="1.6" /></svg>;
const IconSnow = () => <svg viewBox="0 0 24 24" {...S}><path d="M12 3v18M4.5 7.5l15 9M19.5 7.5l-15 9M12 6l-2.5-2.5M12 6l2.5-2.5M12 18l-2.5 2.5M12 18l2.5 2.5" /></svg>;

function transmissionLabel(t: string | null): string | null {
  if (!t) return null;
  return /auto|automa/i.test(t) ? "Automatic" : "Manual";
}

export function SpecsRow({ specs }: { specs?: Specs }) {
  const trans = transmissionLabel(specs?.transmission ?? null);
  const items: JSX.Element[] = [];
  if (specs?.seats) items.push(<Spec key="s" icon={<IconSeat />} label={`${specs.seats}`} />);
  items.push(<Spec key="b" icon={<IconBag />} label={luggageLabel(specs)} />);
  if (trans) items.push(<Spec key="t" icon={<IconGear />} label={trans} />);
  if (specs?.aircon) items.push(<Spec key="a" icon={<IconSnow />} label="A/C" />);
  return <div className="cat-specs">{items}</div>;
}

/**
 * Verified rating — the trust substitute that makes booking an unbranded local
 * partner feel safe (MARKETPLACE_PLAN §3b). Shows the score + review count, or a
 * neutral "Not yet rated" pill when the partner has no published reviews yet (never a fake
 * or empty score).
 */
export function RatingBadge({ rating }: { rating?: CardRating | null }) {
  if (!rating) return <span className="cat-rating cat-rating--new">Not yet rated</span>;
  return (
    <span className="cat-rating" title={`${rating.avg.toFixed(1)} from ${rating.count} verified ${rating.count === 1 ? "review" : "reviews"}`}>
      <IconStar />
      <b>{rating.avg.toFixed(1)}</b>
      <span className="cat-rating-count">· {rating.count}</span>
    </span>
  );
}

function OfferInsuranceDetails({
  options,
  displayCurrency,
  disabled,
  offerLabel,
  onSelect,
}: {
  options: OfferInsuranceOption[];
  displayCurrency: DisplayCurrency;
  disabled?: boolean;
  offerLabel: string;
  onSelect: (extraId: string) => void;
}) {
  if (options.length === 0) return <p className="cat-offer-insurance-none">No additional insurance listed</p>;
  return (
    <div className="cat-offer-insurance-list" role="group" aria-label={`Applicable insurance options for ${offerLabel}`}>
      <span className="cat-offer-insurance-title"><IconShield /> Insurance options</span>
      {options.map(({ extra, currency }) => {
        const pricing = extraPricing(extra);
        return (
          <div className="cat-offer-insurance-option" key={extra.id}>
            <div className="cat-offer-insurance-copy">
              <strong>{extra.name}</strong>
              <span>
                {pricing.kind === "flat"
                  ? `+ ${displayPrice(pricing.amount, currency, displayCurrency)} one-time`
                  : pricing.kind === "daily"
                    ? `+ ${displayPrice(pricing.amount, currency, displayCurrency)}/day`
                    : "Price on request"}
              </span>
            </div>
            <button
              type="button"
              className="cat-offer-insurance-select"
              aria-label={`Select ${offerLabel} with ${extra.name}`}
              disabled={disabled}
              onClick={() => onSelect(extra.id)}
            >
              Choose with insurance
            </button>
          </div>
        );
      })}
    </div>
  );
}

export default function CategoryCard({
  offer, offers, lowestPriceOffer, onBook, disabled, title, displayCurrency, rating, ratingForOffer, insuranceForOffer, taxNoteForOffer, tier,
}: {
  offer: CategoryOffer;
  offers?: CategoryOffer[];
  lowestPriceOffer?: CategoryOffer | null;
  onBook: (o: CategoryOffer, preselectExtraId?: string) => void;
  disabled?: boolean;
  title?: string;
  displayCurrency: DisplayCurrency;
  rating?: CardRating | null;
  ratingForOffer?: (o: CategoryOffer) => CardRating | null;
  insuranceForOffer?: (o: CategoryOffer) => OfferInsuranceOption[];
  /** Tax remark for the day price of an offer; null when there is no tax. */
  taxNoteForOffer?: (o: CategoryOffer) => string | null;
  tier?: OfferTier | null;
}) {
  const offerChoices = offers?.length ? offers : [offer];
  const priceOffer = lowestPriceOffer === undefined ? offer : lowestPriceOffer;
  const summaryOffer = priceOffer ?? offer;
  const [offersOpen, setOffersOpen] = useState(false);
  const offersId = useId();
  const offerTiers = offerChoices.map(offerTier);
  const firstTierKey = offerTiers[0]?.key;
  const displayTier = offerTiers.every((choiceTier) => choiceTier?.key === firstTierKey) ? tier : null;
  const hasPrice = priceOffer?.from_price != null;
  const priceTaxNote = hasPrice ? taxNoteForOffer?.(priceOffer!) : null;
  return (
    <article className="cat-card">
      <div className="cat-media">
        <CategoryImage
          src={offer.image_url}
          name={offer.category_name || offer.name}
          alt={`Representative photo of a ${title || offer.name} vehicle`}
        />
        <span className="cat-representative">Representative vehicle</span>
        <span className="cat-tag">Local partner</span>
        {displayTier && (
          <span className={`cat-tier cat-tier--${displayTier.key}`} title={displayTier.label}>{displayTier.label}</span>
        )}
      </div>
      <div className="cat-body">
        <div className="cat-head">
          <h3>{title || offer.name}</h3>
          {offerChoices.length === 1 && <RatingBadge rating={rating} />}
        </div>
        <p className="cat-similar">Request this category — final car confirmed by the local rental company</p>
        <SpecsRow specs={summaryOffer.specs} />
        {summaryOffer.description && <p className="cat-desc">{summaryOffer.description}</p>}

        {/* Per-offer insurance is shown here for single-offer categories and in each chooser row otherwise. */}
        {offerChoices.length === 1 && (
          <OfferInsuranceDetails
            options={insuranceForOffer?.(offerChoices[0]) ?? []}
            displayCurrency={displayCurrency}
            disabled={disabled}
            offerLabel={title || offer.name}
            onSelect={(extraId) => onBook(offerChoices[0], extraId)}
          />
        )}

        <div className="cat-foot">
          <div className="cat-price">
            {hasPrice ? (
              <>
                <div className="cat-price-main">
                  <span className="cat-price-from">From</span>
                  <b>{displayPrice(priceOffer!.from_price!, priceOffer!.currency, displayCurrency)}<span className="cat-per">/day</span></b>
                </div>
                <div className="cat-price-notes">
                  {priceTaxNote && <span className="cat-price-note cat-tax-note">{priceTaxNote}</span>}
                  <span className="cat-price-note">No payment today</span>
                </div>
              </>
            ) : (
              <b style={{ fontSize: 16 }}>On request</b>
            )}
          </div>
          {offerChoices.length > 1 ? (
            <>
              <button
                type="button"
                className="btn btn-teal cat-book-button cat-offers-toggle"
                aria-expanded={offersOpen}
                aria-controls={offersId}
                disabled={disabled}
                onClick={() => setOffersOpen((open) => !open)}
              >
                {offersOpen ? "Hide offers" : `Choose from ${offerChoices.length} offers`}
              </button>
              <div
                id={offersId}
                className="cat-offer-options"
                role="group"
                aria-label={`Available offers for ${title || offer.name}`}
                hidden={!offersOpen}
              >
                {offerChoices.map((choice, index) => {
                  const choiceTier = offerTier(choice);
                  const insuranceOptions = insuranceForOffer?.(choice) ?? [];
                  const choiceTaxNote = taxNoteForOffer?.(choice);
                  return (
                  <div className="cat-offer-option" key={`${choice.tenant_id}-${index}`}>
                    <div className="cat-offer-option-head">
                      <span className="cat-offer-option-label">
                        Partner offer {index + 1}
                        {choiceTier && <span className={`cat-offer-tier cat-offer-tier--${choiceTier.key}`}>{choiceTier.label}</span>}
                      </span>
                      <strong className="cat-offer-option-price">
                        {choice.from_price == null ? "Price on request" : (
                          <>From {displayPrice(choice.from_price, choice.currency, displayCurrency)}<span className="cat-per">/day</span>
                            {choiceTaxNote && <span className="cat-offer-tax-note">{choiceTaxNote}</span>}
                          </>
                        )}
                      </strong>
                    </div>
                    <div className="cat-offer-rating"><RatingBadge rating={ratingForOffer?.(choice) ?? null} /></div>
                    <SpecsRow specs={choice.specs} />
                    {choice.description && <p className="cat-offer-description">{choice.description}</p>}
                    <OfferInsuranceDetails
                      options={insuranceOptions}
                      displayCurrency={displayCurrency}
                      disabled={disabled}
                      offerLabel={`${title || offer.name} offer ${index + 1}`}
                      onSelect={(extraId) => { setOffersOpen(false); onBook(choice, extraId); }}
                    />
                    <button
                      type="button"
                      className="btn btn-teal cat-offer-select"
                      aria-label={`Select offer ${index + 1} for ${title || offer.name}`}
                      disabled={disabled}
                      onClick={() => { setOffersOpen(false); onBook(choice); }}
                    >
                      Select offer
                    </button>
                  </div>
                  );
                })}
              </div>
            </>
          ) : (
            <button
              type="button"
              className="btn btn-teal cat-book-button"
              aria-label={`Request a ${title || offer.name} car`}
              disabled={disabled}
              onClick={() => onBook(offerChoices[0])}
            >
              Request car
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

function IconStar() {
  return <svg viewBox="0 0 24 24" width={13} height={13} fill="currentColor" stroke="none" style={{ flexShrink: 0 }}><path d="M12 2.5l2.9 5.9 6.5.95-4.7 4.6 1.1 6.5L12 18l-5.8 3 1.1-6.5-4.7-4.6 6.5-.95z" /></svg>;
}

function IconShield() {
  return <svg viewBox="0 0 24 24" width={13} height={13} fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: 5, flexShrink: 0 }}><path d="M12 3l7 3v5c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z" /><path d="M9 12l2 2 4-4" /></svg>;
}
