import { useEffect, useState, useSyncExternalStore } from 'react';

let offset = 0,
  value = Date.now();
let timer: ReturnType<typeof setInterval> | undefined;
const listeners = new Set<() => void>();
function tick() {
  value = Date.now() + offset;
  for (const listener of listeners) listener();
}
export function setClockOffset(next: number) {
  offset = next;
  tick();
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!timer) {
    tick();
    timer = setInterval(tick, 1000);
  }
  return () => {
    listeners.delete(listener);
    if (!listeners.size) {
      clearInterval(timer);
      timer = undefined;
    }
  };
}
export function useClock() {
  return useSyncExternalStore(
    subscribe,
    () => value,
    () => value,
  );
}
export function Clock() {
  const now = useClock();
  return (
    <>
      {new Date(now).toLocaleTimeString('en-IN', {
        timeZone: 'Asia/Kolkata',
        hour12: true,
      })}
    </>
  );
}

// Only deadline transitions affect the surrounding form; seconds belong to countdowns.
export function useBoundaryTime(
  lots: { starts_at: string; ends_at: string }[] | undefined,
  serverOffset: number,
) {
  const [boundary, setBoundary] = useState(0);
  useEffect(() => {
    const now = Date.now() + serverOffset;
    const nextDay =
      Math.floor((now + 19_800_000) / 86_400_000) * 86_400_000 +
      86_400_000 -
      19_800_000;
    const future = (lots || [])
      .flatMap((l) => [Date.parse(l.starts_at), Date.parse(l.ends_at)])
      .filter((t) => t > now);
    const next = Math.min(nextDay, ...future);
    const handle = setTimeout(
      () => setBoundary((v) => v + 1),
      Math.min(2_147_483_647, Math.max(1, next - now + 1)),
    );
    return () => clearTimeout(handle);
  }, [lots, serverOffset, boundary]);
  return Date.now() + serverOffset;
}
