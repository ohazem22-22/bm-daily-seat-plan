import { Env, jsonResponse, verifyAdminPassword } from '../../shared/cfHelpers';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const auth = await verifyAdminPassword(request, env);
  if (!auth.ok) {
    return jsonResponse({ ok: false, error: auth.error }, auth.status);
  }
  return jsonResponse({ ok: true }, 200);
};
