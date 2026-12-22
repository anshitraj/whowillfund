import Link from "next/link";
import { LOGO, NAME } from "@/lib/brand";
import { SITE } from "@/lib/site";

function Folds() {
  return LOGO.folds.map(({ step, d, color }) => (
    <path
      key={step} d={d} stroke={color} strokeWidth={LOGO.stroke} strokeLinecap="round"
      pathLength="1" data-fold style={{ "--step": step } as React.CSSProperties}
    />
  ));
}

export function Mark({ className = "size-6" }: { className?: string }) {
  return (
    <svg viewBox={`0 0 ${LOGO.width} ${LOGO.height}`} className={className} fill="none" aria-hidden>
      <Folds />
    </svg>
  );
}

/** The full name as drawn letters. Set its height; the width follows. The plane flies just above that height. */
export function Lettering({ className = "h-6" }: { className?: string }) {
  return (
    <svg viewBox={NAME.box.join(" ")} className={`w-auto overflow-visible ${className}`} fill="none" aria-hidden>
      {NAME.shapes.map(({ d, color = "currentColor", stroke, filled, opacity, part, step }) => (
        <path
          key={d} d={d} fill={filled ? color : undefined} stroke={stroke ? color : undefined}
          strokeWidth={stroke} strokeOpacity={opacity} strokeLinecap="round" strokeLinejoin="round"
          {...(part === "fold" && { pathLength: 1, style: { "--step": step } as React.CSSProperties })}
          {...{ [`data-${part}`]: true }}
        />
      ))}
    </svg>
  );
}

export function Wordmark() {
  return (
    <Link href="/" className="inline-flex w-fit shrink-0 py-1" aria-label={SITE.name}>
      <Lettering className="h-[21px] sm:h-[25px]" />
    </Link>
  );
}
