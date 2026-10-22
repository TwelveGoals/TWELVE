# Twelve

פלטפורמה לאתגר "12 מיומנויות ב-12 חודשים". הרקע, ההחלטות והכללים נמצאים ב-[CLAUDE.md](CLAUDE.md) וב-[DECISIONS.md](DECISIONS.md).

## הפעלה במחשב

דרישות: Node.js 24 (LTS), Git, VS Code.

```bash
npm install
cp .env.example .env.local   # ולמלא את הערכים מ-Supabase (staging)
npm run dev                  # האתר עולה בכתובת שמודפסת בטרמינל
```

## פקודות

| פקודה                    | מה היא עושה                                                                   |
| ------------------------ | ----------------------------------------------------------------------------- |
| `npm run dev`            | שרת פיתוח עם רענון אוטומטי                                                    |
| `npm run build`          | בדיקת טיפוסים ובנייה לתיקייה `dist`                                           |
| `npm run typecheck`      | בדיקת טיפוסים בלבד                                                            |
| `npm run lint`           | ESLint                                                                        |
| `npm run format`         | סידור קוד עם Prettier                                                         |
| `npm run i18n:check`     | בדיקה ש-en.json ו-he.json זהים במפתחות                                        |
| `npm test`               | בדיקות יחידה (Vitest)                                                         |
| `npm run test:e2e`       | בדיקות קצה לקצה (Playwright). בפעם הראשונה: `npx playwright install chromium` |
| `npm run supabase:check` | בדיקה ש-.env.local מחובר לפרויקט Supabase                                     |
| `npm run db:types`       | יצירת טיפוסי TypeScript ממבנה מסד הנתונים (staging)                           |
| `npm run db:push`        | הרצת migrations חדשים על הפרויקט המקושר                                       |

## Supabase

הפיתוח המקומי עובד מול פרויקט הבדיקות (`twelve-staging`). שינויים במבנה מסד הנתונים נכתבים רק כקבצים ב-`supabase/migrations`, עוברים PR, ורק אחרי המיזוג מורצים:

```bash
npx supabase login                                         # פעם אחת בכל מחשב
npx supabase link --project-ref dwzzubsghxkvvnwgzslf       # פעם אחת, מבקש את סיסמת מסד הנתונים של staging
npm run db:push                                            # אחרי כל מיזוג שכולל migration
npm run db:types                                           # ואז לעדכן את הטיפוסים
```

לא יוצרים ולא משנים טבלאות בממשק של Supabase.

**רשת:** פקודות שמתחברות למסד הנתונים (`db push`, `migration list`, `link`) צריכות פורטים 5432 ו-6543. רשת האורחים של האוניברסיטה (HUJI-guest) חוסמת אותם. מריצים מהבית או מנקודה חמה.

## אתרים

| סביבה       | ענף        | כתובת                                  | Supabase         |
| ----------- | ---------- | -------------------------------------- | ---------------- |
| ייצור       | `main`     | https://twelve-goals.pages.dev         | `twelve-prod`    |
| בדיקות      | `develop`  | https://develop.twelve-goals.pages.dev | `twelve-staging` |
| תצוגה של PR | כל ענף אחר | קישור שמופיע ב-PR                      | `twelve-staging` |

האירוח ב-Cloudflare Pages (פרויקט `twelve-goals`). המשתנים `VITE_SUPABASE_*` מוגדרים שם בנפרד ל-Production ול-Preview.

## מבנה

```
src/
  app/        נקודת כניסה, מסלולים, providers
  features/   תיקייה לכל פיצ'ר
  domain/     כללי המוצר כחישובים טהורים עם בדיקות
  shared/     ui, hooks, lib
  locales/    en.json, he.json
  styles/     tokens.css, global.css
supabase/     migrations, functions, seed
e2e/          בדיקות Playwright
scripts/      כלים (למשל בדיקת התאמת תרגומים)
```

## זרימת עבודה

`main` = ייצור, `develop` = בדיקות. ענף לכל משימה (`feat/`, `fix/`, `chore/`), Pull request אל `develop`, בדיקות אוטומטיות ירוקות ואישור של השנייה לפני מיזוג.
