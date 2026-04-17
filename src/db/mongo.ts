import { MongoClient, type Db } from 'mongodb';

let client: MongoClient | undefined;
let db: Db | undefined;

export type PaperDoc = {
  id: string;
  title: string;
  abstract: string;
  source: 'arxiv' | 'semantic';
};

function inferDbNameFromUri(uri: string): string | undefined {
  try {
    const u = new URL(uri);
    const p = u.pathname?.replace(/^\//, '').trim();
    return p ? p : undefined;
  } catch {
    // mongodb+srv:// URIs are still valid URLs in Node, but if parsing fails, ignore.
    return undefined;
  }
}

export function isMongoConnected(): boolean {
  return Boolean(client) && Boolean(db);
}

export function getDb(): Db {
  if (!db) throw new Error('MongoDB is not connected');
  return db;
}

export async function connectMongo(uri = process.env.MONGODB_URI): Promise<Db> {
  if (db) return db;
  const trimmed = uri?.trim();
  if (!trimmed) throw new Error('MONGODB_URI is not set');

  client = new MongoClient(trimmed);
  await client.connect();

  const dbName =
    process.env.MONGODB_DB?.trim() ||
    inferDbNameFromUri(trimmed) ||
    'research-assistant';

  db = client.db(dbName);

  // Ensure papers.id is unique for upserts.
  await db.collection<PaperDoc>('papers').createIndex({ id: 1 }, { unique: true });

  return db;
}

export async function connectMongoIfConfigured(): Promise<void> {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) return;
  await connectMongo(uri);
}

export async function disconnectMongo(): Promise<void> {
  if (!client) return;
  await client.close();
  client = undefined;
  db = undefined;
}

export function papersCollection() {
  return getDb().collection<PaperDoc>('papers');
}

