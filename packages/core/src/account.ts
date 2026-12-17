export type MemberRole = "owner" | "member";

export interface Account {
  userId: string;
  email: string;
  role: MemberRole;
  agency: { id: string; name: string; slug: string };
}

export interface AccountRepository {
  findByUserId(userId: string): Promise<Account | null>;
}
