import { PICKUP_PAST_MESSAGE, earliestPickupTime, isPickupPast } from "../utils";

interface Props {
  id: string;
  date: string;
  time: string;
  onChange: (time: string) => void;
}

/** Pick-up time in the search card, with the reason when that time is already over. */
export default function PickupTimeField({ id, date, time, onChange }: Props) {
  const past = isPickupPast(date, time);
  const errorId = `${id}-error`;
  return (
    <div className="field">
      <label htmlFor={id}>Pick-up time (Curaçao local time)</label>
      {/* Above the input, so the inputs in one row stay on one line. */}
      {past && <div id={errorId} className="field-error" role="alert">{PICKUP_PAST_MESSAGE}</div>}
      <input
        id={id}
        type="time"
        value={time}
        min={earliestPickupTime(date)}
        aria-invalid={past || undefined}
        aria-describedby={past ? errorId : undefined}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
