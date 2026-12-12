import type { ProfileValues } from '../auth/validation';

export const contactDraftKey = 'an-moc:booking-contact-draft:v1';

// A tab-scoped navigation draft, separate from the profile and demo receipt.
// Preserve partial input too, so correcting the appointment never loses edits.
export function readContactDraft(storage: Pick<Storage, 'getItem'>): ProfileValues | null {
  try {
    const value: unknown = JSON.parse(storage.getItem(contactDraftKey) ?? 'null');
    if (!value || typeof value !== 'object') return null;
    const item = value as Partial<ProfileValues>;
    if (typeof item.fullName !== 'string' || typeof item.email !== 'string' || typeof item.phone !== 'string') return null;
    return { fullName: item.fullName, email: item.email, phone: item.phone };
  } catch { return null; }
}

export function saveContactDraft(storage: Pick<Storage, 'setItem'>, contact: ProfileValues) {
  storage.setItem(contactDraftKey, JSON.stringify({ fullName: contact.fullName, email: contact.email, phone: contact.phone }));
}

export function clearContactDraft(storage: Pick<Storage, 'removeItem'>) {
  storage.removeItem(contactDraftKey);
}
