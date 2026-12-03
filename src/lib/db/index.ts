import { DatabaseRepository } from './types';
import { LocalFileStore } from './local-store';
import { SupabaseStore } from './supabase-store';

let instance: DatabaseRepository | null = null;

export async function getDb(): Promise<DatabaseRepository> {
  if (instance) return instance;

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (supabaseUrl && serviceKey && supabaseUrl.startsWith('http')) {
    try {
      instance = new SupabaseStore(supabaseUrl, serviceKey);
      return instance;
    } catch (err) {
      console.warn('Failed to initialize Supabase store, falling back to LocalStore:', err);
    }
  }

  instance = new LocalFileStore();
  return instance;
}

// Reset instance for testing purposes
export function _resetDbInstance(): void {
  instance = null;
}
