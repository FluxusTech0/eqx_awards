/** Quanto falta para a data, e se hoje já é o dia (ou já passou). */
export function timeLeft(target: Date, now: Date) {
  const total = Math.max(0, Math.floor((target.getTime() - now.getTime()) / 1000));
  return {
    days: Math.floor(total / 86400),
    hours: Math.floor(total / 3600) % 24,
    minutes: Math.floor(total / 60) % 60,
    seconds: total % 60,
    reached: total === 0,
    bigDay: now >= target || now.toDateString() === target.toDateString(),
  };
}
