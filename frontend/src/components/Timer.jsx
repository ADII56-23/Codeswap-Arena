import React, { useState, useEffect, useRef } from 'react';
import { Clock, AlertCircle, Pause } from 'lucide-react';

export default function Timer({ initialSeconds = 0, isPaused = false, status = 'live', onExpire }) {
  const normalizedInitial = Math.max(0, Math.round(Number(initialSeconds) || 0));
  const [secondsLeft, setSecondsLeft] = useState(normalizedInitial);
  const endTimestampRef = useRef(Date.now() + normalizedInitial * 1000);
  const expiredFiredRef = useRef(false);
  const onExpireRef = useRef(onExpire);
  onExpireRef.current = onExpire;

  const isCountdownActive = !isPaused && ['bug_introduction', 'debugging', 'live'].includes(status);

  useEffect(() => {
    setSecondsLeft(normalizedInitial);
    endTimestampRef.current = Date.now() + normalizedInitial * 1000;
    expiredFiredRef.current = normalizedInitial <= 0;
  }, [normalizedInitial, isPaused, status]);

  useEffect(() => {
    if (!isCountdownActive || normalizedInitial <= 0) return;

    const tick = () => {
      const remaining = Math.max(0, Math.ceil((endTimestampRef.current - Date.now()) / 1000));
      setSecondsLeft(remaining);
      if (remaining === 0 && !expiredFiredRef.current) {
        expiredFiredRef.current = true;
        onExpireRef.current?.();
      }
    };

    tick();
    const interval = setInterval(tick, 250);
    return () => clearInterval(interval);
  }, [isCountdownActive, normalizedInitial]);

  const hours = Math.floor(secondsLeft / 3600);
  const minutes = Math.floor((secondsLeft % 3600) / 60);
  const seconds = secondsLeft % 60;

  const formattedTime = [
    hours > 0 ? String(hours).padStart(2, '0') : null,
    String(minutes).padStart(2, '0'),
    String(seconds).padStart(2, '0'),
  ]
    .filter(Boolean)
    .join(':');

  const isUrgent = secondsLeft < 300 && secondsLeft > 0;
  const isCritical = secondsLeft < 60 && secondsLeft > 0;
  const isEnded = secondsLeft === 0;

  let colorClasses = 'bg-[#121215] text-zinc-100 border-[#27272e]';
  if (isPaused) {
    colorClasses = 'bg-[#facc15]/10 text-[#facc15] border-[#facc15]/30';
  } else if (isCritical) {
    colorClasses = 'bg-rose-950/60 text-rose-300 border-rose-800/80 animate-pulse';
  } else if (isUrgent) {
    colorClasses = 'bg-[#facc15]/15 text-[#facc15] border-[#facc15]/40';
  } else if (isEnded) {
    colorClasses = 'bg-[#121215] text-zinc-500 border-[#27272e]';
  }

  return (
    <div className={`inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-xl border text-sm font-semibold tracking-wider font-mono shadow-sm transition-all ${colorClasses}`}>
      {isPaused ? (
        <Pause className="w-4 h-4 text-[#facc15]" />
      ) : isCritical ? (
        <AlertCircle className="w-4 h-4 text-rose-400 animate-bounce" />
      ) : (
        <Clock className="w-4 h-4 text-[#facc15]" />
      )}

      <span>{isEnded ? '00:00 - TIME EXPIRED' : formattedTime}</span>

      {isPaused && (
        <span className="text-[10px] uppercase tracking-wider bg-amber-500/20 text-amber-300 px-1.5 py-0.5 rounded font-sans font-bold">
          Paused
        </span>
      )}
    </div>
  );
}
