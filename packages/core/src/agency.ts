export interface Agency {
  id: string;
  name: string;
  slug: string;
  createdAt: Date;
}

export interface NewAgency {
  name: string;
  slug: string;
}

export class AgencySlugTakenError extends Error {
  constructor(slug: string) {
    super(`Agency slug "${slug}" is already taken`);
    this.name = "AgencySlugTakenError";
  }
}

export interface AgencyRepository {
  create(agency: NewAgency): Promise<Agency>;
  findBySlug(slug: string): Promise<Agency | null>;
}
