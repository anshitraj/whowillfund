import styles from "./water.module.css";

/**
 * Loading water for a busy button or panel. The parent needs `relative isolate`.
 * `seconds` is roughly how long the work takes. Text colour sets the water colour.
 */
export function Water({ seconds, className = "text-accelerator" }: { seconds: number; className?: string }) {
  return (
    <span className={`${styles.water} ${className}`} style={{ "--seconds": `${seconds * 1.6}s` } as React.CSSProperties} aria-hidden>
      <span className={`${styles.fill} ${styles.ahead}`} />
      <span className={styles.fill} />
    </span>
  );
}
