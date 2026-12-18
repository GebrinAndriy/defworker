"use client";

import { useActionState, type ReactNode } from "react";
import { startDemoAction, type DemoState } from "./demo-actions";

const initialState: DemoState = { status: "idle" };

export function TryDemo({ className = "btn btn--primary", children = "Try the demo" }: { className?: string; children?: ReactNode }) {
  const [state, formAction, pending] = useActionState(startDemoAction, initialState);
  return (
    <form action={formAction}>
      <button className={className} type="submit" disabled={pending} aria-busy={pending}>
        {children}
      </button>
      {state.status === "limited" ? (
        <p className="alert try-demo__alert" role="alert">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
