# MedTime

**Medication reminder & adherence tracker** built with React Native (Expo).  
Offline-first, privacy-focused, and designed for real daily use.

---

## Highlights

| Area | What it does |
|------|----------------|
| **Today’s schedule** | Builds a live dose list, tracks taken / skipped / missed, shows daily progress |
| **Smart reminders** | Local notifications with **Taken · Snooze 10m · Skip** actions |
| **Flexible schedules** | Daily, weekly, monthly, yearly, custom interval, as-needed |
| **Refill tracker** | Stock counts, low-stock alerts, restock flow |
| **History & calendar** | Dose log + month view of what’s due |
| **Secure access** | Biometrics + optional PIN (SecureStore) |
| **Backup** | Export / import medicines & history as JSON |
| **Theming** | Light / dark mode |

---

## Features

### Medication management
- Add, edit, archive medicines (pill, liquid, injection, ointment, supplement, other)
- Dosage, category, notes, multi-dose timings (up to N times/day)
- Start / end date windows and pattern-based recurrence

### Adherence
- Mark dose **taken** or **skip** from home or notification actions
- Auto-logs **missed** doses when the window passes
- Circular progress for today’s completion

### Notifications
- Exact local alarms (Android exact alarm + boot persistence)
- Per-medicine reminder on/off and sound (default / silent)
- Low-stock push when inventory hits the refill threshold

### Privacy & data
- On-device storage (AsyncStorage); PIN in SecureStore
- Face ID / Touch ID unlock with PIN fallback
- Full backup share + restore (no account required)

---

## Tech stack

| Layer | Choice |
|-------|--------|
| Framework | **Expo 53** · React Native 0.79 · React 19 |
| Navigation | **Expo Router** (file-based) |
| Runtime | Hermes · New Architecture |
| Storage | AsyncStorage · Expo SecureStore |
| Auth | Expo Local Authentication |
| Alerts | Expo Notifications (categories + Android channels) |
| UI | Reanimated · SVG · Linear Gradient · custom theme |
| Quality | TypeScript · Jest (schedule / dose-time unit tests) |

---

## App map

```
Splash → Auth (biometric / PIN)
       → Home (today’s doses + quick actions)
            ├── Add / Edit medication
            ├── Calendar
            ├── History log
            ├── Refill tracker
            └── Backup · PIN · Theme
```

---

## Run locally

```bash
npm install
npx expo start
# or
npm run ios
npm run android
```

```bash
npm test   # unit tests
```

> Notifications and biometrics need a **dev build** / device (`expo run:ios` / `expo run:android`); they are limited in Expo Go.

---

## Resume one-liner

> **MedTime** — Cross-platform medication tracker with schedule engine, actionable local notifications, refill alerts, biometric lock, and offline JSON backup (React Native / Expo / TypeScript).
