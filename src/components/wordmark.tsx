import Link from "next/link";
import { LOGO, NAME } from "@/lib/brand";
import { SITE } from "@/lib/site";

function Shapes({ of }: { of: typeof NAME.shapes }) {
  return of.map(({ d, stroke, part }) => (
    <path
      key={d} d={d} fill={stroke ? "none" : "currentColor"} stroke={stroke ? "currentColor" : undefined} strokeWidth={stroke}
      {...{ [`data-${part}`]: true }}
    />
  ));
}

export function Mark({ className = "size-6" }: { className?: string }) {
  return (
    <svg viewBox={`0 0 ${LOGO.size} ${LOGO.size}`} className={`overflow-visible ${className}`} aria-hidden>
      <Shapes of={LOGO.shapes} />
    </svg>
  );
}

/** The logo and short name. Set its height; the width follows. */
export function Lettering({ className = "h-6" }: { className?: string }) {
  return (
    <svg viewBox={`0 0 ${NAME.width} ${NAME.height}`} className={`w-auto overflow-visible ${className}`} aria-hidden>
      <Shapes of={NAME.shapes} />
    </svg>
  );
}

export function Wordmark() {
  return (
    <Link href="/" className="inline-flex w-fit shrink-0 items-center py-1 max-md:min-h-11" aria-label={SITE.name}>
      <Lettering className="h-[23px] sm:h-[26px]" />
    </Link>
  );
}
