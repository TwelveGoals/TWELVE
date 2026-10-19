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

| פקודה                | מה היא עושה                                                                   |
| -------------------- | ----------------------------------------------------------------------------- |
| `npm run dev`        | שרת פיתוח עם רענון אוטומטי                                                    |
| `npm run build`      | בדיקת טיפוסים ובנייה לתיקייה `dist`                                           |
| `npm run typecheck`  | בדיקת טיפוסים בלבד                                                            |
| `npm run lint`       | ESLint                                                                        |
| `npm run format`     | סידור קוד עם Prettier                                                         |
| `npm run i18n:check` | בדיקה ש-en.json ו-he.json זהים במפתחות                                        |
| `npm test`           | בדיקות יחידה (Vitest)                                                         |
| `npm run test:e2e`   | בדיקות קצה לקצה (Playwright). בפעם הראשונה: `npx playwright install chromium` |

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
