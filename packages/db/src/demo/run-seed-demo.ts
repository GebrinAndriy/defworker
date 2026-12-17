import { config } from "dotenv";
import { createDatabase } from "../postgres";
import { seedDemo } from "./seed-demo";

config({ path: "../../.env.local", quiet: true });

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set in .env.local");

console.log(`Demo agency: ${await seedDemo(createDatabase(url), new Date())}`);
process.exit(0);
