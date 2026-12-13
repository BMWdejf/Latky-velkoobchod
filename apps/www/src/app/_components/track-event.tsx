"use client";

import { useEffect, useRef } from "react";
import { type TrackedEvent, track } from "@/lib/tracking";

/** Records one event when a server page is shown. */
export function TrackEvent({ event }: { event: TrackedEvent }) {
  const sent = useRef(false);

  useEffect(() => {
    if (sent.current) {
      return;
    }
    sent.current = true;
    track(event);
    // The mark of a new order is used once, so a reload does not count it again.
    if (event.name === "purchase") {
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, [event]);

  return null;
}
