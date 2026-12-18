"use client";

import { useEffect } from "react";

// Pictures marked data-motion play only while on screen, so a loop below the fold starts from its first frame when reached.
export function MotionObserver() {
  useEffect(() => {
    const observer = new IntersectionObserver((entries) => entries.forEach((entry) => entry.target.classList.toggle("is-in", entry.isIntersecting)), { rootMargin: "0px 0px -10% 0px" });
    document.querySelectorAll("[data-motion]").forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, []);
  return null;
}
