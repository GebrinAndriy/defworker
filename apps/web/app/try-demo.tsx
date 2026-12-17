import { startDemoAction } from "./demo-actions";

export function TryDemo() {
  return (
    <form action={startDemoAction}>
      <button type="submit">Try the demo</button> <span>No sign-up: look around a sample agency&apos;s dashboard.</span>
    </form>
  );
}
