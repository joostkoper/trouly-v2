import { createSupabaseClient } from '@/lib/supabase';
import { saveRegistryVisibility } from '@/lib/registry-visibility-client';

/**
 * Utility functions for managing registry privacy settings
 */

/**
 * Make a registry public
 */
export async function makeRegistryPublic(coupleId: string) {
  const result = await saveRegistryVisibility(coupleId, true);
  if (!result.ok) {
    console.error('Error making registry public:', result);
    throw new Error(result.error || 'Failed to make registry public');
  }

  return true;
}

/**
 * Make a registry private
 */
export async function makeRegistryPrivate(coupleId: string) {
  const result = await saveRegistryVisibility(coupleId, false);
  if (!result.ok) {
    console.error('Error making registry private:', result);
    throw new Error(result.error || 'Failed to make registry private');
  }

  return true;
}

/**
 * Check if user is the owner of a registry
 */
export async function checkRegistryOwnership(userId: string, coupleId: string) {
  const supabase = createSupabaseClient();

  const { data, error } = await supabase
    .from('registry_members')
    .select('role')
    .eq('registry_id', coupleId)
    .eq('user_id', userId)
    .in('role', ['owner','editor'])
    .maybeSingle();

  if (error) {
    console.error('Error checking registry ownership:', error);
    return false;
  }

  return Boolean(data);
}
