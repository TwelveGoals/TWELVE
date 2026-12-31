import { useState } from 'react';
import { useTranslation } from 'react-i18next';

type Outcome = 'copied' | 'manual' | null;

// Shares the app: the phone's share sheet, else the link copied, else shown to copy by hand. Also
// the invite step on home before the journey starts (31.12).
export function useInvite() {
  const { t } = useTranslation();
  const [outcome, setOutcome] = useState<Outcome>(null);
  // The address of this environment: staging shares staging, production shares production.
  const url = window.location.origin;

  const invite = async () => {
    setOutcome(null);
    const text = t('invite.shareText');
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: t('app.name'), text, url });
        return;
      } catch (error) {
        // She closed the share sheet: nothing to say.
        if (error instanceof DOMException && error.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setOutcome('copied');
    } catch {
      setOutcome('manual');
    }
  };

  return { invite, outcome, url };
}
