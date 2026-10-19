import styles from './HomePage.module.css';

// Placeholder: the real home screen is built in phase 2. It only shows that tokens and fonts load.
export function HomePage() {
  return (
    <section className={styles.page}>
      <h1 className={styles.title}>Twelve</h1>
      <div className={styles.card}>
        <span className={`num ${styles.number}`}>12 / 12</span>
      </div>
    </section>
  );
}
