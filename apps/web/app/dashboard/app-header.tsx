import type { Account } from "@defworker/core";
import { Brand } from "../components/brand";
import { signOutAction } from "./actions";

export function AppHeader({ account }: { account: Account }) {
  return (
    <header className="app__head">
      <div className="app__head-in">
        <Brand href="/dashboard" />
        <div className="app__agency">
          <span className="app__logo" aria-hidden="true">
            {account.agency.name.slice(0, 1).toUpperCase()}
          </span>
          <b>{account.agency.name}</b>
          {account.agency.isDemo ? null : <span>{account.email}</span>}
        </div>
        <form action={signOutAction}>
          <button className="btn btn--ghost btn--small" type="submit">
            {account.agency.isDemo ? "Leave the demo" : "Sign out"}
          </button>
        </form>
      </div>
    </header>
  );
}
