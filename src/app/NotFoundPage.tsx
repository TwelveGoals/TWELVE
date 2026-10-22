import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

// Placeholder: final design arrives with the app shell.
export function NotFoundPage() {
  const { t } = useTranslation();

  return (
    <section data-testid="not-found">
      <h1>{t('notFound.title')}</h1>
      <Link to="/">{t('notFound.backHome')}</Link>
    </section>
  );
}
