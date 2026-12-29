/** Price summary lines: a label and an already formatted amount per row; the last row is the total. */
export default function PriceLines({ lines, note }: { lines: [label: string, amount: string][]; note?: string }) {
  return (
    <div className="price-lines">
      <dl>
        {lines.map(([label, amount], index) => (
          <div key={label} className={index === lines.length - 1 ? "price-line price-line--total" : "price-line"}>
            <dt>{label}</dt>
            <dd>{amount}</dd>
          </div>
        ))}
      </dl>
      {note && <p>{note}</p>}
    </div>
  );
}
