"use client";

export function PrintButton() {
  return (
    <button className="btn btn--primary btn--small" type="button" onClick={() => window.print()}>
      Save as PDF
    </button>
  );
}
