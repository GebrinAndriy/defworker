import type { Metadata } from "next";
import { requireAccount } from "@/lib/auth/current-account";
import { signOutAction } from "./actions";

export const metadata: Metadata = { title: "Dashboard: DefWorker" };

export default async function DashboardPage() {
  const account = await requireAccount();

  return (
    <main>
      <h1>{account.agency.name}</h1>
      <p>
        Signed in as {account.email} ({account.role}).
      </p>
      <p>No sites yet. Adding sites comes next.</p>
      <form action={signOutAction}>
        <button type="submit">Sign out</button>
      </form>
    </main>
  );
}
