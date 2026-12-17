import { z } from "zod";

export const slugParamSchema = z.string().regex(/^[a-z0-9-]{1,48}$/);
