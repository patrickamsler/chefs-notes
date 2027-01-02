import { Icon } from "../shared/icon.tsx";
import styles from "./timer-button.module.scss";

interface TimerButtonProps {
  /** The time as the step gives it, such as "8–10 minutes". */
  time: string;
  start: () => void;
}

export function TimerButton({ time, start }: TimerButtonProps) {
  return (
    <button type="button" aria-label={`Start timer, ${time}`} className={styles.timerButton} onClick={start}>
      <Icon name="timer" />
      {time}
    </button>
  );
}
