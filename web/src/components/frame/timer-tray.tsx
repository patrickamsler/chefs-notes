import { useEffect, useReducer } from "react";
import { useCookingNavigation } from "../../browser/page-history.ts";
import { formatClock } from "../../model/format.ts";
import { getTimeLeft, type Timer, useTimers, useTimerStore } from "../../model/timers.ts";
import { Icon } from "../shared/icon.tsx";
import styles from "./timer-tray.module.scss";

interface TimerTrayProps {
  /** Lines up with the content of cooking mode. */
  cooking?: boolean;
}

/** All timers, whatever recipe they belong to. Nothing without any. */
export function TimerTray({ cooking = false }: TimerTrayProps) {
  const timers = useTimers();
  useTicking(timers.some(({ state }) => state === "running"));
  if (timers.length === 0) return null;
  return (
    <div
      role="region"
      aria-label="Timers"
      className={cooking ? `${styles.timerTray} ${styles.cooking}` : styles.timerTray}
    >
      {timers.map((timer) => (
        <TimerItem key={timer.id} timer={timer} />
      ))}
    </div>
  );
}

/** Renders often enough that no clock skips a second. */
function useTicking(isActive: boolean): void {
  const [, tick] = useReducer((count: number) => count + 1, 0);
  useEffect(() => {
    if (!isActive) return;
    const interval = setInterval(tick, 250);
    return () => clearInterval(interval);
  }, [isActive]);
}

function TimerItem({ timer }: { timer: Timer }) {
  const { id, recipe, step, label, state } = timer;
  const store = useTimerStore();
  const { open } = useCookingNavigation();
  const isDone = state === "done";
  return (
    <div className={isDone ? `${styles.timer} ${styles.done}` : styles.timer}>
      <button type="button" aria-label={`Go to ${label}`} className={styles.open} onClick={() => open(recipe, step)}>
        <span className={styles.label}>{isDone ? `${label} is done` : label}</span>
        <span className={styles.clock}>{formatClock(getTimeLeft(timer))}</span>
      </button>
      {state === "running" && (
        <button type="button" aria-label="Pause timer" className="icon-button" onClick={() => store.pause(id)}>
          <Icon name="pause" />
        </button>
      )}
      {state === "paused" && (
        <button type="button" aria-label="Resume timer" className="icon-button" onClick={() => store.resume(id)}>
          <Icon name="play_arrow" />
        </button>
      )}
      <button type="button" aria-label="Remove timer" className="icon-button" onClick={() => store.remove(id)}>
        <Icon name="close" />
      </button>
    </div>
  );
}
