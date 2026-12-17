import Link from "next/link";
import { TryDemo } from "./try-demo";

export default function HomePage() {
  return (
    <main>
      <h1>DefWorker</h1>
      <p>Website monitoring for web agencies: uptime, SSL and speed checks for every client site.</p>
      <p>
        <Link href="/sign-up">Create an account</Link> or <Link href="/sign-in">sign in</Link>
      </p>
      <TryDemo />
    </main>
  );
}
