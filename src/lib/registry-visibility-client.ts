export type RegistryVisibilityResponse =
  | { ok: true; registry: { id: string; is_public: boolean } }
  | { ok: false; error: string; missing?: string[] };

type RegistryVisibilityPayload = {
  ok?: unknown;
  registry?: unknown;
  error?: unknown;
  missing?: unknown;
};

export async function saveRegistryVisibility(registryId: string, isPublic: boolean): Promise<RegistryVisibilityResponse> {
  const response = await fetch(`/api/registries/${encodeURIComponent(registryId)}/visibility`, {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ isPublic }),
  });

  const payload = (await response.json().catch(() => null)) as RegistryVisibilityPayload | null;
  if (
    response.ok &&
    payload?.ok === true &&
    payload.registry &&
    typeof payload.registry === 'object' &&
    typeof (payload.registry as { id?: unknown }).id === 'string' &&
    typeof (payload.registry as { is_public?: unknown }).is_public === 'boolean'
  ) {
    return {
      ok: true,
      registry: payload.registry as { id: string; is_public: boolean },
    };
  }

  return {
    ok: false,
    error: typeof payload?.error === 'string' ? payload.error : 'visibility_update_failed',
    missing: Array.isArray(payload?.missing) ? payload.missing : undefined,
  };
}
