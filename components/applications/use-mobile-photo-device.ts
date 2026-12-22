"use client";

import { useSyncExternalStore } from "react";

const touchQuery = "(pointer: coarse) and (hover: none)";

export function isMobilePhotoDevice() {
  // iPadOS with a trackpad can have a desktop pointer and a Mac user agent.
  return /Android|iPad|iPhone|Mobile/i.test(navigator.userAgent) ||
    (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1) ||
    (navigator.maxTouchPoints > 0 && window.matchMedia(touchQuery).matches);
}

function subscribe(callback: () => void) {
  const query = window.matchMedia(touchQuery);
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
}

export function useMobilePhotoDevice() {
  return useSyncExternalStore(subscribe, isMobilePhotoDevice, () => false);
}
