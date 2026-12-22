export const APPLICATION_STATUS = {
  draft: "Draft",
  needs_input: "Needs your input",
  queued: "Ready for review",
  copied: "Prompt copied",
  sent: "Pitch sent",
  submitted: "Submitted",
  interview: "Interview",
  accepted: "Accepted",
  declined: "Declined",
  failed: "Failed",
};

export function statusLabel(status: string) {
  return Object.hasOwn(APPLICATION_STATUS, status)
    ? APPLICATION_STATUS[status as keyof typeof APPLICATION_STATUS]
    : "Draft";
}
