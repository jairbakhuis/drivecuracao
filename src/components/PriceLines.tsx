type Line = [label: string, amount: string];

/** Price summary: lines with a label and an already formatted amount, closed by one or more totals. */
export default function PriceLines({ lines = [], totals, note }: { lines?: Line[]; totals: Line[]; note?: string }) {
  const row = (className: string) => ([label, amount]: Line, index: number) => (
    <div key={index} className={className}>
      <dt>{label}</dt>
      <dd>{amount}</dd>
    </div>
  );
  return (
    <div className="price-lines">
      <dl>
        {lines.map(row("price-line"))}
        {totals.map(row("price-line price-line--total"))}
      </dl>
      {note && <p>{note}</p>}
    </div>
  );
}
