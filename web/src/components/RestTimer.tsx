import { fmtDuration } from '../lib';
import { useTimer } from '../store';

export default function RestTimer() {
  const { endsAt, remaining, total, add, stop } = useTimer();
  if (endsAt === null) return null;
  const pct = total > 0 ? Math.min(100, (remaining / total) * 100) : 0;
  return (
    <div className="rest-timer" role="timer">
      <div className="bar" style={{ width: `${pct}%` }} />
      <div className="rest-inner">
        <button className="btn ghost sm" onClick={() => add(-15)}>−15</button>
        <div className="time">
          <small>Pause</small>
          <strong>{fmtDuration(remaining)}</strong>
        </div>
        <button className="btn ghost sm" onClick={() => add(15)}>+15</button>
        <button className="btn primary sm" onClick={stop}>Überspringen</button>
      </div>
    </div>
  );
}
