// Local campaign progress persistence, scoped per identity.
//
// Guests get an ephemeral 'guest' bucket that is claimed into the account
// bucket when they register or log in. Accounts keep their own bucket, so
// logging out does not erase the progress made while signed in.

export type ProgressOwner = 'guest' | `user:${string}`;

const KEY_PREFIX = 'cb_campaign_v1:';

function storageKey(owner: ProgressOwner): string {
  return `${KEY_PREFIX}${owner}`;
}

function readOwner(owner: ProgressOwner): string[] {
  try {
    const raw = localStorage.getItem(storageKey(owner));
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((value): value is string => typeof value === 'string');
  } catch {
    return [];
  }
}

function writeOwner(owner: ProgressOwner, names: string[]) {
  try {
    localStorage.setItem(storageKey(owner), JSON.stringify(names));
  } catch {
    // Storage unavailable (private mode, quota): progress stays in memory.
  }
}

export function loadCampaignProgress(owner: ProgressOwner): string[] {
  return readOwner(owner);
}

export function saveCampaignProgress(owner: ProgressOwner, names: string[]) {
  writeOwner(owner, names);
}

// Merge guest progress into the user's bucket and clear the guest bucket.
export function claimGuestCampaignProgress(userId: string): string[] {
  const guest = readOwner('guest');
  const userOwner: ProgressOwner = `user:${userId}`;
  const merged = [...readOwner(userOwner)];
  for (const name of guest) {
    if (!merged.includes(name)) merged.push(name);
  }
  writeOwner(userOwner, merged);
  writeOwner('guest', []);
  return merged;
}
