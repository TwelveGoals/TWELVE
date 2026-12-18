import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { useSession } from '@/features/auth/session';
import { useAppNow } from '@/shared/lib/clock';
import { Icon, type IconName } from '@/shared/ui/Icon';
import styles from './Bell.module.css';
import {
  badgeText,
  monthName,
  notificationLink,
  unreadCount,
  useMarkAllRead,
  useNotifications,
  whenText,
  type Notification,
  type NotificationType,
} from './notifications';

const ICONS: Record<NotificationType, IconName> = {
  checkin_open: 'sun',
  empty_month_7: 'compass',
  empty_month_3: 'compass',
  empty_month_1: 'compass',
  log_on_time: 'pencil',
  month_summary: 'trophy',
  skill_suggested: 'plusSpark',
};

const TONES: Record<NotificationType, string | undefined> = {
  checkin_open: styles.toneBrand,
  empty_month_7: styles.toneGold,
  empty_month_3: styles.toneGold,
  empty_month_1: styles.toneGold,
  log_on_time: styles.toneSoft,
  month_summary: styles.toneBrand,
  skill_suggested: styles.toneSoft,
};

// The bell at the top of every screen (#92, decisions of 28.11). A badge counts the unread ones.
// Opening it marks them all read, while the ones that were new keep their dot until it closes.
// A phone (below 640px) opens a full screen with a way back; from 640px a glass panel under the
// bell, closed by a click outside or Escape. It sits on the page itself, like the log sheet, so
// media queries place it rather than the app's container.
export function Bell() {
  const { t, i18n } = useTranslation();
  const { data: session } = useSession();
  const userId = session?.user.id;
  const { data: list, isError, refetch } = useNotifications(userId);
  const markAllRead = useMarkAllRead(userId);
  const now = useAppNow();
  const [open, setOpen] = useState(false);
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const [position, setPosition] = useState<CSSProperties>({});
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLElement>(null);
  const count = unreadCount(list);

  function show() {
    const unread = list?.filter((item) => item.readAt === null) ?? [];
    setFresh(new Set(unread.map((item) => item.id)));
    if (unread.length > 0) markAllRead.mutate();
    setOpen(true);
  }

  function close(returnFocus = true) {
    setOpen(false);
    if (returnFocus) button.current?.focus();
  }

  // Under the bell, its end edge in line with the bell's, whichever way the page reads.
  useLayoutEffect(() => {
    if (!open || !button.current) return;
    const place = () => {
      const rect = button.current!.getBoundingClientRect();
      const rtl = document.documentElement.dir === 'rtl';
      setPosition({
        '--bell-top': `${rect.bottom + 10}px`,
        '--bell-end': `${rtl ? rect.left : window.innerWidth - rect.right}px`,
      } as CSSProperties);
    };
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    panel.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      button.current?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const label = count > 0 ? t('bell.labelNew', { count }) : t('bell.label');

  return (
    <>
      <button
        ref={button}
        type="button"
        className={styles.bell}
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => (open ? close() : show())}
      >
        <Icon name="bell" className={count > 0 ? styles.ringing : undefined} />
        {count > 0 && (
          <span className={styles.badge} aria-hidden="true">
            {badgeText(count)}
          </span>
        )}
      </button>
      {open &&
        createPortal(
          <>
            <div className={styles.scrim} aria-hidden="true" onClick={() => close()} />
            <section
              ref={panel}
              className={styles.panel}
              style={position}
              role="dialog"
              aria-modal="true"
              aria-labelledby="bell-title"
              tabIndex={-1}
            >
              <header className={styles.head}>
                <button
                  type="button"
                  className={styles.back}
                  aria-label={t('bell.back')}
                  onClick={() => close()}
                >
                  <Icon name="chevron" />
                </button>
                <h2 id="bell-title" className={styles.title}>
                  {t('bell.title')}
                </h2>
                <button
                  type="button"
                  className={styles.close}
                  aria-label={t('bell.close')}
                  onClick={() => close()}
                >
                  <Icon name="x" />
                </button>
              </header>
              {isError ? (
                <div className={styles.empty}>
                  <p>{t('bell.failed')}</p>
                  <button type="button" className={styles.retry} onClick={() => void refetch()}>
                    {t('bell.retry')}
                  </button>
                </div>
              ) : list && list.length === 0 ? (
                <div className={styles.empty}>
                  <span className={styles.emptyIcon} aria-hidden="true">
                    <Icon name="bell" />
                  </span>
                  <p className={styles.emptyTitle}>{t('bell.emptyTitle')}</p>
                  <p className={styles.emptyText}>{t('bell.emptyText')}</p>
                </div>
              ) : (
                <div className={styles.list}>
                  {groupByDay(list ?? [], now()).map((group) => (
                    <div key={group.key} className={styles.group}>
                      <h3 className={styles.groupTitle}>{t(`bell.${group.key}`)}</h3>
                      <ul className={styles.stack}>
                        {group.items.map(({ item, index }) => (
                          <Item
                            key={item.id}
                            item={item}
                            isNew={fresh.has(item.id)}
                            index={index}
                            text={t(`bell.types.${item.type}`, {
                              month: monthName(item.params, i18n.language),
                              name: typeof item.params.name === 'string' ? item.params.name : '',
                            })}
                            when={whenText(item.createdAt, now(), i18n.language)}
                            newLabel={t('bell.new')}
                            onOpen={() => close(false)}
                          />
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>,
          document.body,
        )}
    </>
  );
}

// "Today" and "Earlier" (Miri, 3.12, option A2 of the demo), by the day on the user's clock.
function groupByDay(list: Notification[], now: Date) {
  const today = now.toDateString();
  const groups: { key: 'today' | 'earlier'; items: { item: Notification; index: number }[] }[] = [
    { key: 'today', items: [] },
    { key: 'earlier', items: [] },
  ];
  list.forEach((item, index) => {
    const isToday = new Date(item.createdAt).toDateString() === today;
    groups[isToday ? 0 : 1]!.items.push({ item, index });
  });
  return groups.filter((group) => group.items.length > 0);
}

type ItemProps = {
  item: Notification;
  isNew: boolean;
  index: number;
  text: string;
  when: string;
  newLabel: string;
  onOpen: () => void;
};

function Item({ item, isNew, index, text, when, newLabel, onOpen }: ItemProps) {
  return (
    <li className={styles.item} style={{ '--i': index } as CSSProperties}>
      <Link
        to={notificationLink(item.type, item.params)}
        className={isNew ? `${styles.link} ${styles.isNew}` : styles.link}
        onClick={onOpen}
      >
        <span className={`${styles.tile} ${TONES[item.type] ?? ''}`} aria-hidden="true">
          <Icon name={ICONS[item.type]} />
        </span>
        <span className={styles.text}>
          {isNew && <span className={styles.srOnly}>{newLabel}: </span>}
          {text}
        </span>
        {isNew && <span className={styles.dot} aria-hidden="true" />}
        <span className={styles.when}>{when}</span>
      </Link>
    </li>
  );
}
