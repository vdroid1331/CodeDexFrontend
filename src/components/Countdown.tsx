import { useEffect, useState } from "react";

import { formatDuration } from "../utils/format";

/** The time that is left until `to`. `ahead` is how far the server's clock is ahead. */
function Countdown({ to, ahead }: { to: string; ahead: number }) {
  const secondsLeft = () => Math.max(Math.ceil((Date.parse(to) - Date.now() - ahead) / 1000), 0);
  const [, setTick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setTick((tick) => tick + 1), 500);
    return () => clearInterval(timer);
  }, []);
  // Not announced each second by screen readers
  return (
    <span className="tabular-nums" role="timer" aria-live="off">
      {formatDuration(secondsLeft())}
    </span>
  );
}

export default Countdown;
