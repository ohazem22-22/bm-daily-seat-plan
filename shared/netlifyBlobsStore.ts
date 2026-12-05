import { getStore } from '@netlify/blobs';
import type { Context } from '@netlify/functions';

export function getSeatPlanStore(context: Context) {
  const storeName = context.deploy?.context === 'production' ? 'seat-plan' : 'seat-plan-preview';
  return getStore({ name: storeName, consistency: 'strong' });
}
