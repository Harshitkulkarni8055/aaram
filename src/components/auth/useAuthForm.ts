import { useState } from 'react';
import { copy } from '@/constants/copy';
import type { AuthErrors, SignInForm } from '@/lib/auth';
import { firstName } from '@/lib/format';
import { haptics } from '@/lib/haptics';
import { useAppStore } from '@/store/useAppStore';
import { organizationById } from '@/store/useSession';
import { showToast } from '@/store/useToast';

// Errors appear after the button is pressed, and each one goes away when its field changes.
export function useAuthForm<T extends SignInForm>(initial: T, submit: (form: T) => AuthErrors | null | Promise<AuthErrors | null>) {
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState<AuthErrors>({});
  const [busy, setBusy] = useState(false);

  const change = (patch: Partial<T>) => {
    setForm((f) => ({ ...f, ...patch }));
    setErrors((e) => Object.fromEntries(Object.entries(e).filter(([field]) => !(field in patch))));
  };
  // When it works, the root layout sees the new token and opens Home.
  const send = async () => {
    if (busy) return;
    setBusy(true);
    const found = await submit(form);
    setBusy(false);
    if (found) {
      setErrors(found);
      return;
    }
    haptics.success();
    const { nurses, currentNurseId, orgId } = useAppStore.getState();
    const name = nurses.find((n) => n.id === currentNurseId)?.name ?? '';
    showToast(copy.auth.welcome(firstName(name), organizationById(orgId).name));
  };
  return { form, errors, busy, change, send, failed: Object.keys(errors).length > 0 };
}
