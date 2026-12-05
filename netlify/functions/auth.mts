import type { Config } from '@netlify/functions';
import { netlifyJson, verifyPasswordHeader } from '../../shared/seatPlanCore';

export default async (req: Request) => {
  const auth = await verifyPasswordHeader(req, Netlify.env.get('ADMIN_PASSWORD'));
  if (!auth.ok) {
    return netlifyJson({ ok: false, error: auth.error }, auth.status);
  }
  return netlifyJson({ ok: true }, 200);
};

export const config: Config = {
  path: '/api/auth',
  method: 'POST',
};
