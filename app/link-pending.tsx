"use client";
import { useLinkStatus } from "next/link";

/** Render inside a <Link>: marks the link as pending from the click until the next page arrives,
 * so a slow server never looks like a dead button. Purely visual (the page itself stays unchanged). */
export function LinkPending() {
  const { pending } = useLinkStatus();
  return <span className="at-link-pending" data-pending={pending ? "true" : undefined} aria-hidden="true" />;
}
