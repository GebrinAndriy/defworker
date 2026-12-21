export interface UserCredentials {
  id: string;
  email: string;
  passwordHash: string;
}

export class EmailTakenError extends Error {
  constructor() {
    super("An account with this email already exists");
    this.name = "EmailTakenError";
  }
}

export interface UserRepository {
  create(user: { email: string; passwordHash: string }): Promise<{ id: string }>;
  findByEmail(email: string): Promise<UserCredentials | null>;
  findById(id: string): Promise<UserCredentials | null>;
  // One transaction: the new hash is stored and every session of the user ends, on every device.
  replacePassword(userId: string, passwordHash: string): Promise<void>;
}

export interface PasswordHasher {
  hash(password: string): Promise<string>;
  // With a null hash it still does the full work and returns false, so timing does not reveal unknown emails.
  verify(password: string, hash: string | null): Promise<boolean>;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}
