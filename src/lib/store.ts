import { memoryStore } from "./memory-store";
import { pgStore } from "./pg-store";
import type { Store } from "./types";

// Uses the database when DATABASE_URL is set, otherwise the local demo file.
export const store: Store = process.env.DATABASE_URL ? pgStore : memoryStore;
export const accountStore = store.accounts;
