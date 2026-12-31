import type { TFunction } from 'i18next';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { paths } from '@/app/paths';
import { useAdminData, useIsAdmin } from '@/features/admin/admin';
import { useSession } from '@/features/auth/session';
import { SignOutButton } from '@/features/auth/SignOutButton';
import { FeedbackCard } from '@/features/feedback/FeedbackCard';
import { PhoneNotifications } from '@/features/notifications/PhoneNotifications';
import { useJourneyStatus } from '@/features/journey/journeySetup';
import { type TimelineStation, useJourneyTimeline } from '@/features/journey/journeyTimeline';
import { StationsRing } from '@/features/journey/StationsRing';
import { localDate } from '@/domain/journeyStart';
import { useAppNow } from '@/shared/lib/clock';
import type { Address } from '@/shared/lib/i18n';
import { applyTheme, useThemeChoice, type ThemeChoice } from '@/shared/lib/theme';
import { Icon, type IconName } from '@/shared/ui/Icon';
import { LanguageSwitch } from '@/shared/ui/LanguageSwitch';
import { PageHeader } from '@/shared/ui/PageHeader';
import { saveAddress, useSavedAddress } from './addressSync';
import { InviteCard } from '@/features/profile/InviteCard';
import { CloseAccount } from './CloseAccount';
import { savePrivacy, saveLanguage, setPushKinds, useSettingsProfile } from './settings';
import styles from './SettingsPage.module.css';

// Settings (#121, decisions of 15.12, Miri, option A of a demo): glass cards by topic under a card
// with the journey's ring. Every choice is saved at once, with a small "Saved". Phone: one column.
// From 640px the cards pack in two columns, each card where it fits; their order keeps the two
// columns close to the same height, so neither ends in a hole.
export function SettingsPage() {
  const { t } = useTranslation();
  const { data: session } = useSession();
  const queryClient = useQueryClient();
  const [note, setNote] = useState<'saved' | 'failed' | null>(null);
  const userId = session?.user.id;
  const { data: profile } = useSettingsProfile(session);
  const { data: isAdmin } = useIsAdmin(session);

  useEffect(() => {
    if (!note) return;
    const timer = setTimeout(() => setNote(null), 2500);
    return () => clearTimeout(timer);
  }, [note]);

  const save = (work: Promise<unknown>) => {
    setNote(null);
    work.then(
      () => setNote('saved'),
      () => setNote('failed'),
    );
  };

  return (
    <div className={styles.page} data-layout="wide">
      <PageHeader title={t('nav.settings')} />
      {/* Three columns on desktop, each ending on one line; below that the columns melt away and
          the cards flow on their own (#134). */}
      <div className={styles.cards}>
        <div className={styles.column}>
          <JourneyCard />
          <Card icon="palette" title={t('settings.look.title')}>
            <LanguageSwitch
              onChange={(language) => userId && save(saveLanguage(userId, language))}
            />
            <ThemeTiles onPick={() => setNote('saved')} />
          </Card>

          <Card icon="chat" title={t('settings.address.title')}>
            <AddressChoice
              onPick={(address) => userId && save(saveAddress(queryClient, userId, address))}
            />
          </Card>
        </div>

        <div className={styles.column}>
          <Card icon="bell" title={t('settings.notifications.title')}>
            <p className={styles.muted}>{t('settings.notifications.text')}</p>
            {userId && profile && (
              <PhoneNotifications
                userId={userId}
                kinds={profile.pushKinds}
                isAdmin={isAdmin === true}
                onKinds={(kinds) => setPushKinds(queryClient, userId, kinds)}
                onSaved={() => setNote('saved')}
                onFailed={() => setNote('failed')}
              />
            )}
          </Card>

          <Card icon="lock" title={t('settings.privacy.title')}>
            <PrivacyChoice
              onPick={(isPrivate) => userId && save(savePrivacy(queryClient, userId, isPrivate))}
            />
          </Card>

          <Card icon="user" title={t('settings.account.title')}>
            <div className={styles.row}>
              <SignOutButton />
            </div>
            <CloseAccount />
          </Card>
        </div>

        <div className={styles.column}>
          <AdminCard />
          <InviteCard />
          <div className={`${styles.slot} ${styles.fill}`}>
            <FeedbackCard />
          </div>
        </div>
      </div>
      <p className={styles.note} data-tone={note ?? undefined} role="status">
        {note === 'saved' && (
          <>
            <Icon name="check" />
            {t('settings.saved')}
          </>
        )}
        {note === 'failed' && t('settings.failed')}
      </p>
    </div>
  );
}

function Card({
  icon,
  title,
  children,
}: {
  icon: IconName;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className={`${styles.card} ${styles.slot}`}>
      <h2 className={styles.cardTitle}>
        <span className={styles.cardIcon}>
          <Icon name={icon} />
        </span>
        {title}
      </h2>
      {children}
    </section>
  );
}

// Admins only (rule 10): the way to the admin screen, with what is waiting there (#123).
function AdminCard() {
  const { t } = useTranslation();
  const { data: session } = useSession();
  const { data: isAdmin } = useIsAdmin(session);
  const { data } = useAdminData(isAdmin === true);
  if (!isAdmin) return null;
  const waiting =
    (data?.skills.filter((s) => s.status === 'pending').length ?? 0) +
    (data?.feedback.filter((f) => !f.handledAt).length ?? 0);

  return (
    <Card icon="sliders" title={t('settings.admin.title')}>
      <p className={styles.muted}>
        {waiting > 0 ? t('settings.admin.waiting', { count: waiting }) : t('settings.admin.calm')}
      </p>
      <Link to={paths.admin} className={styles.adminLink}>
        {t('settings.admin.open')}
      </Link>
    </Card>
  );
}

// The user's name in the middle of the journey's ring, and where the journey stands.
function JourneyCard() {
  const { t, i18n } = useTranslation();
  const { data: session } = useSession();
  const { data: profile } = useSettingsProfile(session);
  const { data: status } = useJourneyStatus(session);
  const { data: timeline } = useJourneyTimeline(session);
  const appNow = useAppNow();
  const today = status ? localDate(appNow(), status.timeZone) : undefined;
  const monthStart = today ? `${today.slice(0, 8)}01` : '';
  const name = profile?.username ?? '';

  return (
    <section className={`${styles.card} ${styles.journey} ${styles.slot}`}>
      <StationsRing
        stations={timeline ?? EMPTY_RING}
        lit={timeline?.find((s) => s.startsOn === monthStart)?.monthIndex}
        monthStart={monthStart}
      >
        <span className={styles.initial}>{name.charAt(0).toUpperCase()}</span>
      </StationsRing>
      <div className={styles.journeyText}>
        <p className={styles.name}>
          <bdi>{name}</bdi>
        </p>
        {today && timeline !== undefined && (
          <p className={styles.muted}>
            {journeyLine(timeline, today, monthStart, t, i18n.language)}
          </p>
        )}
      </div>
    </section>
  );
}

// Twelve quiet stations while the journey loads or before there is one.
const EMPTY_RING = Array.from({ length: 12 }, (_, i) => ({
  monthIndex: i + 1,
  startsOn: '9999-12-01',
  skillId: null,
  confirmedAt: null,
  result: null,
}));

function journeyLine(
  timeline: TimelineStation[] | null,
  today: string,
  monthStart: string,
  t: TFunction,
  language: string,
) {
  if (!timeline?.length) return t('settings.journey.none');
  const first = timeline[0]!.startsOn;
  if (today < first) {
    const date = new Intl.DateTimeFormat(language, {
      day: 'numeric',
      month: 'long',
      timeZone: 'UTC',
    }).format(new Date(`${first}T00:00:00Z`));
    return t('settings.journey.before', { date });
  }
  const current = timeline.find((s) => s.startsOn === monthStart);
  return current
    ? t('settings.journey.month', { index: current.monthIndex })
    : t('settings.journey.done');
}

const THEMES: ThemeChoice[] = ['light', 'dark', 'system'];

// Light, dark or the device's, each with a small picture of itself. themeSync saves it.
function ThemeTiles({ onPick }: { onPick: () => void }) {
  const { t } = useTranslation();
  const current = useThemeChoice();
  return (
    <div className={styles.tiles} role="group" aria-label={t('theme.label')}>
      {THEMES.map((choice) => (
        <button
          key={choice}
          type="button"
          className={styles.tile}
          aria-pressed={current === choice}
          onClick={() => {
            applyTheme(choice);
            onPick();
          }}
        >
          <span className={styles.swatch} data-theme-swatch={choice} aria-hidden="true" />
          {t(`theme.${choice}`)}
        </button>
      ))}
    </div>
  );
}

const ADDRESSES = ['female', 'male', 'neutral'] as const;

// The three forms of address, with a speech bubble showing how the app will sound in Hebrew.
function AddressChoice({ onPick }: { onPick: (address: Address) => void }) {
  const { t } = useTranslation();
  const { data: saved } = useSavedAddress();
  const current = saved === undefined ? undefined : (saved ?? 'neutral');
  const example = current && t(`profileSetup.addressAs.${current}Example`, { lng: 'he' });
  return (
    <>
      <p key={current} className={styles.bubble} lang="he" dir="rtl" aria-hidden="true">
        {example?.replace(/^["״“]|["״”]$/g, '')}
      </p>
      <div className={styles.segments} role="group" aria-label={t('settings.address.title')}>
        {ADDRESSES.map((option) => (
          <button
            key={option}
            type="button"
            className={styles.segment}
            aria-pressed={current === option}
            onClick={() => current !== option && onPick(option === 'neutral' ? null : option)}
          >
            {t(`profileSetup.addressAs.${option}`)}
          </button>
        ))}
      </div>
      <p className={styles.muted}>{t('settings.address.note')}</p>
    </>
  );
}

function PrivacyChoice({ onPick }: { onPick: (isPrivate: boolean) => void }) {
  const { t } = useTranslation();
  const { data: session } = useSession();
  const { data: profile } = useSettingsProfile(session);
  return (
    <fieldset className={styles.options}>
      <legend className={styles.hidden}>{t('settings.privacy.title')}</legend>
      {(['private', 'public'] as const).map((option) => (
        <label key={option} className={styles.option}>
          <input
            type="radio"
            name="privacy"
            checked={profile ? profile.isPrivate === (option === 'private') : false}
            onChange={() => onPick(option === 'private')}
          />
          <span>
            <span className={styles.optionTitle}>{t(`profileSetup.${option}`)}</span>
            <span className={styles.optionHint}>{t(`profileSetup.${option}Hint`)}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}
