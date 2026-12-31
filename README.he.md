<div dir="rtl">

<div align="center">

<img src="public/icons/icon-512.png" alt="הלוגו של Twelve: טבעת של 12 נקודות" width="96">

# Twelve

‏**Twelve עוזרת ללמוד 12 מיומנויות ב-12 חודשים: יעד מדיד אחד בכל חודש, שננעל ב-1 לחודש.**

‏[English](README.md) · [לאתר החי](https://twelvegoals.app)

[![CI](https://github.com/TwelveGoals/TWELVE/actions/workflows/ci.yml/badge.svg?branch=develop)](https://github.com/TwelveGoals/TWELVE/actions/workflows/ci.yml)
[![Node.js 24](https://img.shields.io/badge/Node.js-24-5B3FD9)](.nvmrc)
[![TypeScript 6](https://img.shields.io/badge/TypeScript-6-5B3FD9)](package.json)

<img src="docs/images/home-desktop-he.webp" alt="מסך הבית בדצמבר: יעד של עמידת ידיים במשך 30 שניות, טבעת עם ימי האימון, השיא עד עכשיו ו-12 החודשים של המסע" width="820">

</div>

**תוכן העניינים:** [למה Twelve](#למה-twelve) · [איך זה עובד](#איך-זה-עובד) · [יכולות](#יכולות) · [צילומי מסך](#צילומי-מסך) · [טכנולוגיות](#טכנולוגיות) · [תחילת עבודה](#תחילת-עבודה) · [פיתוח](#פיתוח) · [תיעוד](#תיעוד)

## למה Twelve

"ללמוד גיטרה" קל להגיד וקשה לסיים: אין לזה מספר ואין תאריך סיום. Twelve הופכת משאלה כזאת ליעד אחד שאפשר למדוד, נותנת לו חודש אחד, ומראה לאורך הדרך איפה עומדים.

הרעיון נולד בהשראת _Month to Master_ של Max Deutsch. ‏Twelve היא פרויקט עצמאי ואינה קשורה אליו.

## איך זה עובד

1. **מתחילים מסע.** יש בו 12 תחנות, אחת לכל חודש, והוא מתחיל ב-1 לחודש הבא.
2. **מגדירים יעד מדיד.** לדוגמה: לפתור קובייה הונגרית בתוך 60 שניות, בלי עזרה. אפשר לשנות אותו עד שהחודש מתחיל. ב-1 לחודש הוא ננעל, לכולם.
3. **מתעדים את האימונים.** מוסיפים את הזמן שהושקע, ואם היה ניסיון לעמוד באתגר, גם את התוצאה.
4. **עושים צ'ק-אין פעם בשבוע.** מספרים איך הרגיש השבוע, מה עזר ומה הפריע.
5. **רואים את סיכום החודש.** התיעוד קובע אם היעד הושג. אחר כך בוחרים את האתגר הבא.

## יכולות

- **לדעת בדיוק לאן מכוונים.** ליעד יש מספר, יחידה ותנאים לבחירה, כמו "ברצף אחד" או "מול קהל".
- **להתחיל בלי דף ריק.** אפשר לבחור מספרייה של 34 מיומנויות עם יעדים מוצעים, או להוסיף מיומנות משלכם.
- **לקבל תוצאה שאפשר לסמוך עליה.** היא מגיעה מתיעוד האימונים, לא מדירוג עצמי.
- **לזהות פער מוקדם.** מסך הבית משווה את האימונים לתוכנית ומודיע כשנוצר פיגור.
- **להסתכל אחורה על כל חודש.** גרף מראה את הדרך ליעד, לצד האימונים, השעות והצ'ק-אינים השבועיים.
- **לקבל תזכורות איפה שנוח.** התזכורות מגיעות באפליקציה, ואם מפעילים אותן, גם לטלפון.
- **להשתמש בדרך שלכם.** עברית מלאה (מימין לשמאל) ואנגלית, במצב בהיר ובמצב כהה.

## צילומי מסך

בכל צילומי המסך מופיע חשבון הדגמה.

<div align="center">

<img src="docs/images/journey-desktop-he.webp" alt="מסך המסע: 12 התחנות, היעד של דצמבר בעמידת ידיים ולוח שנה של ימי האימון" width="820">

**המסע.** השנה כולה: 12 תחנות, ולוח שנה של הימים שבהם התאמנתם.

<img src="docs/images/month-summary-desktop-dark-he.webp" alt="סיכום החודש במצב כהה: היעד של הקובייה ההונגרית הושג, גרף של תוצאות שיורדות מ-3:12 ל-0:58, והצ'ק-אינים השבועיים" width="820">

**סיכום החודש**, במצב כהה. כשחודש מסתיים, המסך מראה אם היעד הושג ואיך הגעתם לשם.

<img src="docs/images/goal-setup-mobile-he.webp" alt="הגדרת יעד בטלפון: סוג המדידה, מספר, יחידה ותנאים, עם תצוגה מקדימה של היעד" width="195">
<img src="docs/images/log-practice-mobile-he.webp" alt="תיעוד אימון בטלפון: היום, הזמן שהושקע והאם היה ניסיון לעמוד באתגר" width="195">
<img src="docs/images/home-mobile-hebrew.webp" alt="מסך הבית בטלפון בעברית, מימין לשמאל" width="195">
<img src="docs/images/journey-mobile-dark-he.webp" alt="מסך המסע בטלפון במצב כהה" width="195">

**בטלפון:** הגדרת יעד, תיעוד אימון, הבית בעברית, והמסע במצב כהה.

</div>

## טכנולוגיות

| כלי                                      | תפקיד                                                                 |
| ---------------------------------------- | --------------------------------------------------------------------- |
| React, Vite, TypeScript                  | האתר                                                                  |
| React Router, TanStack Query             | ניווט ונתונים מהשרת                                                   |
| react-hook-form, zod                     | טפסים ובדיקות תקינות                                                  |
| CSS Modules                              | עיצוב, עם משתני עיצוב (design tokens) ב-`src/styles/tokens.css`       |
| react-i18next                            | עברית ואנגלית                                                         |
| Supabase                                 | Postgres עם הרשאות ברמת השורה (RLS), כניסה, משימות מתוזמנות ופונקציות |
| Cloudflare Pages                         | אחסון האתר                                                            |
| Web Push                                 | התראות לטלפון, בלי שירות התראות חיצוני                                |
| Resend, Sentry, Cloudflare Web Analytics | אימייל, דוחות שגיאה וסטטיסטיקות תנועה                                 |
| Vitest, Playwright, pgTAP                | בדיקות יחידה, בדיקות קצה לקצה ובדיקות מסד נתונים                      |

## תחילת עבודה

### דרישות

- ‏[Node.js](https://nodejs.org) בגרסה 24 ומעלה, עם npm
- ‏[Git](https://git-scm.com), עם גישה לריפו הפרטי הזה
- ‏Supabase להתחבר אליו, אחד מאלה:
  - ‏**Staging:** חברות בפרויקט `twelve-staging`. כך הצוות עובד.
  - **מקומי:** [Docker Desktop](https://www.docker.com/products/docker-desktop/). אין צורך בחשבון Supabase.

### שלבים

**1. שכפול הריפו**

<div dir="ltr">

```bash
git clone https://github.com/TwelveGoals/TWELVE.git
cd TWELVE
git checkout develop
```

</div>

תוצאה צפויה: הפקודה `git branch --show-current` מדפיסה `develop`.

**2. התקנת החבילות**

<div dir="ltr">

```bash
npm ci
```

</div>

תוצאה צפויה: הפקודה מסתיימת בלי שורות `npm error`.

**3. יצירת קובץ הסביבה**

<div dir="ltr">

```bash
cp .env.example .env.local
```

</div>

תוצאה צפויה: קובץ <code dir="ltr">.env.local</code> חדש עם ערכים ריקים. Git מתעלם ממנו.

**4. מילוי הערכים**

‏<em>Staging:</em> מעתיקים את שני הערכים מלוח הבקרה של Supabase, תחת <span dir="ltr">`twelve-staging` > Project Settings > API Keys</span>.

_מקומי:_ מפעילים את Supabase על המחשב כש-Docker Desktop פועל. ההרצה הראשונה מורידה כמה GB.

<div dir="ltr">

```bash
npx supabase start
npx supabase status -o env
```

</div>

תוצאה צפויה: רשימה של ערכים. מעתיקים את `API_URL` אל `VITE_SUPABASE_URL`, ואת `PUBLISHABLE_KEY` אל `VITE_SUPABASE_PUBLISHABLE_KEY`.

**5. בדיקת החיבור**

<div dir="ltr">

```bash
npm run supabase:check
```

</div>

תוצאה צפויה: `Connected to` ושם השרת. עם Supabase מקומי מופיעה גם הודעה שאימות האימייל כבוי. זה בסדר: אפשר להירשם בלי קוד.

**6. הפעלת האתר**

<div dir="ltr">

```bash
npm run dev
```

</div>

תוצאה צפויה: <code dir="ltr">Local: http://localhost:5173/</code>. פותחים את הכתובת ורואים את מסך הכניסה, ושם אפשר ליצור חשבון.

### משתני סביבה

| שם                              | חובה | מאיפה הוא מגיע                                                          |
| ------------------------------- | ---- | ----------------------------------------------------------------------- |
| `VITE_SUPABASE_URL`             | כן   | לוח הבקרה של Supabase, או `API_URL` של ה-Supabase המקומי                |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | כן   | לוח הבקרה של Supabase, או `PUBLISHABLE_KEY` של ה-Supabase המקומי        |
| `VITE_VAPID_PUBLIC_KEY`         | לא   | מפתח ה-VAPID הציבורי של staging. בלעדיו, התראות לטלפון אינן זמינות      |
| `VITE_SENTRY_DSN`               | לא   | מוגדר רק בסביבת Production של Cloudflare. בסביבה המקומית לא ממלאים אותו |

כל מה שמתחיל ב-<code dir="ltr">VITE_</code> נשלח לדפדפן. לעולם אין לשים כאן מפתח סודי או מפתח `service_role`.

### פתרון בעיות

| בעיה                                                    | מה לעשות                                                                           |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| בקונסול כתוב `Missing VITE_SUPABASE_URL`                | למלא את <code dir="ltr">.env.local</code>                                          |
| בקונסול כתוב שהמפתח הציבורי "holds a secret key"        | להחליף אותו במפתח הציבורי (publishable key)                                        |
| באתר מופיע פס של שעון בדיקות ותאריך אחר                 | השעון של staging הוזז. ראו [שעון בדיקות](docs/supabase.md#test-clock-staging-only) |
| `db:push`, `link` או `migration list` לא מצליחים להתחבר | הרשת חוסמת את הפורטים של מסד הנתונים. ראו [רשת](docs/supabase.md#network)          |
| ל-Playwright אין דפדפן להריץ                            | להריץ פעם אחת `npx playwright install chromium`                                    |

## פיתוח

### פקודות

| פקודה                    | מה היא עושה                                                                   |
| ------------------------ | ----------------------------------------------------------------------------- |
| `npm run dev`            | שרת פיתוח עם רענון אוטומטי                                                    |
| `npm run build`          | בדיקת טיפוסים ובנייה אל `dist`                                                |
| `npm run typecheck`      | בדיקת טיפוסים בלבד                                                            |
| `npm run lint`           | ESLint                                                                        |
| `npm run format`         | עיצוב הקוד עם Prettier                                                        |
| `npm run format:check`   | בדיקת עיצוב הקוד בלי לשנות קבצים                                              |
| `npm run i18n:check`     | בדיקה שב-en.json וב-he.json יש אותם מפתחות                                    |
| `npm test`               | בדיקות יחידה (Vitest)                                                         |
| `npm run test:e2e`       | בדיקות קצה לקצה (Playwright). בפעם הראשונה: `npx playwright install chromium` |
| `npm run supabase:check` | בדיקה ש-<code dir="ltr">.env.local</code> מתחבר לפרויקט Supabase              |
| `npm run db:types`       | יצירת טיפוסי TypeScript מסכמת מסד הנתונים (staging)                           |
| `npm run db:push`        | החלת מיגרציות חדשות על הפרויקט המקושר                                         |
| `npm run db:test`        | בדיקות מסד נתונים (pgTAP) מול ה-Supabase המקומי                               |

### מבנה

<div dir="ltr">

```
src/
  app/        נקודת הכניסה, נתיבים, ספקי הקשר
  features/   תיקייה לכל יכולת
  domain/     כללי המוצר כחישובים טהורים ובדוקים
  shared/     רכיבי ממשק, הוקים, ספריות עזר
  locales/    en.json, he.json
  styles/     tokens.css, global.css
supabase/     מיגרציות, פונקציות, תבניות אימייל, קטעי שאילתות, בדיקות מסד נתונים
e2e/          בדיקות קצה לקצה
scripts/      כלי עזר (למשל בדיקה שמפתחות התרגום תואמים)
docs/         מדריכים ותמונות לקובץ הזה
```

</div>

### סביבות

| סביבה              | ענף       | כתובת                                  | Supabase         |
| ------------------ | --------- | -------------------------------------- | ---------------- |
| Production         | `main`    | https://twelvegoals.app                | `twelve-prod`    |
| Staging            | `develop` | https://develop.twelve-goals.pages.dev | `twelve-staging` |
| תצוגה מקדימה של PR | ענף אחר   | הקישור מופיע ב-PR                      | `twelve-staging` |

האתר מתארח ב-Cloudflare Pages (פרויקט `twelve-goals`). משתני <code dir="ltr">VITE_SUPABASE_*</code> מוגדרים שם בנפרד ל-Production ול-Preview.

### בדיקות

- **בדיקות יחידה** (`npm test`) נמצאות ליד הקוד שהן בודקות. ה-CI מריץ אותן בכל pull request, יחד עם בדיקת הטיפוסים, lint, עיצוב הקוד, בדיקת התרגום והבנייה.
- **בדיקות מסד נתונים** (`npm run db:test`) רצות מול Supabase מקומי. ה-CI מריץ אותן כש-<code dir="ltr">supabase/</code> משתנה.
- **בדיקות קצה לקצה** (`npm run test:e2e`) רצות ב-CI על pull requests אל `main`.

### תהליך העבודה

‏<span dir="ltr">`main` = production</span>, <span dir="ltr">`develop` = staging</span>. ענף לכל משימה (<span dir="ltr">`feat/`, `fix/`, `chore/`</span>), pull request אל `develop`, בדיקות ירוקות ואישור של השותפה השנייה לפני המיזוג.

## תיעוד

- ‏[DECISIONS.md](DECISIONS.md): רקע, כללי המוצר, ארכיטקטורה ותוכנית העבודה
- ‏[CLAUDE.md](CLAUDE.md): כללי העבודה וההיקף, בקצרה
- ‏[docs/supabase.md](docs/supabase.md): מיגרציות, בדיקות מסד נתונים, מנהלות ושעון הבדיקות
- ‏[docs/backup-restore.md](docs/backup-restore.md): גיבויים ליליים ואיך לשחזר מהם

</div>
