export type MemberRole = "owner" | "member";

export interface Account {
  userId: string;
  email: string;
  role: MemberRole;
  // A demo agency is shared by every visitor, so nothing in it can be changed.
  agency: { id: string; name: string; slug: string; isDemo: boolean };
}

export interface AccountRepository {
  findByUserId(userId: string): Promise<Account | null>;
  findDemoUserId(): Promise<string | null>;
}

// A demo visitor still needs the sign-in form to reach their own agency.
export function isSignedInToOwnAgency(account: Account | null): boolean {
  return account !== null && !account.agency.isDemo;
}
