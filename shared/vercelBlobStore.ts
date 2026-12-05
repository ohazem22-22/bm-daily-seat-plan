import { get, put } from '@vercel/blob';
import type { StoredSeatPlan } from './types';

const BLOB_PATHNAME = 'current_seat_plan.json';

export async function readVercelSeatPlan(): Promise<StoredSeatPlan | null> {
  const result = await get(BLOB_PATHNAME, {
    access: 'private',
    useCache: false,
  });

  if (!result || result.statusCode !== 200 || !result.stream) {
    return null;
  }

  return (await new Response(result.stream).json()) as StoredSeatPlan;
}

export async function writeVercelSeatPlan(plan: StoredSeatPlan): Promise<void> {
  await put(BLOB_PATHNAME, JSON.stringify(plan), {
    access: 'private',
    allowOverwrite: true,
    addRandomSuffix: false,
    contentType: 'application/json',
    cacheControlMaxAge: 60,
  });
}
