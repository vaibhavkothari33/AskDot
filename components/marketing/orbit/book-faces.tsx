import type { CSSProperties } from "react";
import { type Kind, type SourceItem } from "./items";
import { styles } from "./styles";

const GLYPH: Record<Kind, string[]> = {
  Page: ["M3 5h18v14H3z", "M3 9h18"],
  PDF: ["M6 3h8l4 4v14H6z", "M14 3v4h4"],
  FAQ: [
    "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z",
    "M9.5 9.2a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.7",
    "M12 17h.01",
  ],
  Note: ["M5 4h14v16H5z", "M8 9h8", "M8 13h8", "M8 17h5"],
};

export function Glyph({ kind, className }: { kind: Kind; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {GLYPH[kind].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}

/** Colours a book takes from its source. */
export function bookVars(item: SourceItem): CSSProperties {
  return {
    "--cover": item.cover,
    "--spine": item.spine,
    "--endpaper": item.endpaper,
  } as CSSProperties;
}

/**
 * The six sides of a hardcover. `mini` is the tiny decorative book in the headline: it skips
 * the printed first page and text, which would be unreadable at that size.
 */
export function BookFaces({ item, mini = false }: { item: SourceItem; mini?: boolean }) {
  return (
    <div className={styles.b3d}>
      <div className={`${styles.face} ${styles.front}`}>
        <div className={styles.cv} data-ink={item.ink}>
          {!mini && (
            <div className={styles.coverInner}>
              <div className={styles.coverTop}>
                <span className={styles.kind}>{item.kind}</span>
                <Glyph kind={item.kind} className={styles.glyph} />
              </div>
              <span className={styles.ttl}>{item.title}</span>
            </div>
          )}
          <div className={styles.sheen} />
        </div>
        {!mini && <div className={styles.inside} />}
      </div>
      {!mini && (
        <div className={`${styles.face} ${styles.page1}`}>
          <span className={styles.pageKind}>{item.kind}</span>
          <span className={styles.pageTitle}>{item.title}</span>
          <span className={styles.pageNote}>{item.note}</span>
          <span className={styles.pageFoot}>{item.size}</span>
        </div>
      )}
      <div className={`${styles.face} ${styles.back}`} />
      <div className={`${styles.face} ${styles.spine}`} />
      <div className={`${styles.face} ${styles.fore}`} />
      <div className={`${styles.face} ${styles.top}`} />
      <div className={`${styles.face} ${styles.bottom}`} />
    </div>
  );
}
