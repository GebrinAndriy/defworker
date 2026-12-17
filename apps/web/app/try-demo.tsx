import { startDemoAction } from "./demo-actions";

export function TryDemo({ variant = "primary" }: { variant?: "primary" | "ghost" }) {
  return (
    <form action={startDemoAction}>
      <button className={`btn btn--${variant}`} type="submit">
        Try the demo
      </button>
    </form>
  );
}
