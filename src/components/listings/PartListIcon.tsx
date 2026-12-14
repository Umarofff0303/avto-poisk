import styles from './PartListIcon.module.css';

export type PartListIconKind = 'add' | 'saved' | 'list';

export function PartListIcon({ kind, size = 24 }: { kind: PartListIconKind; size?: number }) {
  return <span aria-hidden="true" className={`${styles.icon} ${styles[kind]}`} style={{ '--part-icon-size': `${size}px` } as React.CSSProperties} />;
}
