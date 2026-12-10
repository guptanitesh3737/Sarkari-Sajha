import { useEffect, useState } from 'react';

/** A seconds counter that ticks down to 0 once per second after being set. */
export const useCountdown = () => {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (value > 0) {
      const timer = setInterval(() => setValue((prev) => prev - 1), 1000);
      return () => clearInterval(timer);
    }
  }, [value]);
  return [value, setValue] as const;
};
