import { cx } from './cx';
import styles from './YearRing.module.css';

/** A song's year in a ring: the mark on every card. Mint when it was placed right, red when not. */
export function YearRing({ year, size = 'medium', outcome }: { year: number; size?: 'medium' | 'large'; outcome?: 'correct' | 'incorrect' }) {
  return <span className={cx(styles.ring, size === 'large' && styles.large, outcome && styles[outcome])}>{year}</span>;
}
