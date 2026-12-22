import type { Plan } from "@/lib/credit-packs";

/** Native fragment navigation scrolls to the plan and activates its :target highlight. */
export function PlanLink({ pack }: { pack: Plan }) {
  return (
    <a href={`/pricing#plan-${pack.id}`} className={`action w-full ${pack.recurring ? "" : "action-dark"}`}>
      Get {pack.name}
    </a>
  );
}
