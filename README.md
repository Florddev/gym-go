# GymGo

Application Android de programmes de musculation avec **mode séance verrouillé** : pendant une série le téléphone est épinglé sur l'app, pendant le repos il redevient libre, et à la fin du repos l'app reprend la main d'elle-même.

Plan de référence : `~/.claude/plans/j-aimerais-cr-er-une-application-memoized-pelican.md`

## Démarrer

```bash
npm install
npm run db:generate      # régénère les migrations après un changement de src/db/schema.ts
npm test                 # moteur de séance + calculs (35 tests, aucun device requis)
npm run typecheck
npm run lint
```

Le verrouillage repose sur du code natif : **Expo Go ne suffit pas**, il faut un *development build*.

```bash
npx eas build --profile development --platform android   # build cloud, aucun JDK local requis
npx expo start --dev-client
```

Pour un build local, il faut JDK 17 + Android SDK, puis `npx expo run:android`.

## Les trois contraintes qui dictent l'architecture

1. **Le verrou est dissuasif, pas absolu.** `Activity.startLockTask()` sans provisioning « device owner » place l'app en épinglage d'écran : Home et Aperçu sont neutralisés, mais l'utilisateur sort en maintenant Retour + Aperçu. C'est volontaire — une app qui piège un téléphone en salle de sport est dangereuse, et le kiosque inviolable n'est pas distribuable.

2. **Une app en arrière-plan ne peut pas se remettre au premier plan** (Android 10+). La reprise après le repos passe donc par une **notification full-screen intent** déclenchée par une alarme exacte, exactement comme un réveil, avec un repli par permission de superposition puis par notification sonore.

3. **Aucun timer JS n'est fiable.** Le repos est stocké comme un **timestamp absolu** (`restEndsAt`) ; le service de premier plan et l'alarme ne font que réveiller l'app, et l'UI recalcule toujours le restant depuis l'horloge. Dérive impossible, reprise après kill exacte.

## Architecture

```
src/
  session/
    machine.ts          Réducteur pur : toutes les transitions de séance (testé)
    plan.ts             Aplatit une séance en liste de séries, gère supersets et échauffements (testé)
    metrics.ts          e1RM Epley, progression, volume (testé)
    store.ts            Zustand : relie le réducteur aux effets natifs et à la base
  db/
    schema.ts           Drizzle : 8 tables. Une ligne par série planifiée, pas un compteur
    client.ts           expo-sqlite en mode synchrone (le driver drizzle expo est 'sync')
    queries/            programs · exercises · sessions · stats
    seed.ts             ~105 exercices préchargés, idempotent par version
  app/                  Routes expo-router
  ui/                   Design system (dark-first, gros chiffres, cibles ≥ 56 dp)
modules/gym-kiosk/      Module natif Expo local, Kotlin
```

Le moteur de séance ne connaît ni React, ni Android, ni SQLite : chaque transition reçoit un `now` explicite. C'est ce qui rend les 35 tests possibles sans device.

### Module natif `gym-kiosk`

| Fichier | Rôle |
|---|---|
| `GymKioskModule.kt` | Pont Expo : épinglage, immersif, keep-awake, DND, permissions |
| `RestTimerService.kt` | Service de premier plan (`specialUse`), notification à chronomètre décroissant, actions +30 s / Passer |
| `RestScheduler.kt` | `setExactAndAllowWhileIdle` — le filet qui survit au Doze |
| `RestAlarmReceiver.kt` | Notification full-screen intent : ramène l'activité, même écran verrouillé |
| `FloatingCountdown.kt` | Bulle de décompte déplaçable au-dessus des autres apps |

### Machine à états

```
idle → preparing → set_active → logging → resting → set_active … → finished
                    (verrouillé)          (libre)
transversal : paused · interrupted (sortie manuelle de l'épinglage)
```

## Permissions

| Permission | Sans elle |
|---|---|
| `POST_NOTIFICATIONS` | Pas de décompte hors de l'app |
| `USE_FULL_SCREEN_INTENT` | Retour manuel via la notification |
| `SCHEDULE_EXACT_ALARM` | Reprise possiblement retardée de quelques minutes |
| `SYSTEM_ALERT_WINDOW` | Pas de bulle flottante |
| `ACCESS_NOTIFICATION_POLICY` | Pas de Ne Pas Déranger automatique |

Aucune n'est bloquante : `src/app/onboarding/permissions.tsx` explique chacune et son mode dégradé.

## Ce qui reste à faire

- **Compilation native non vérifiée** — pas de JDK ni d'Android SDK sur cette machine, et `api.expo.dev` est injoignable depuis cet environnement. Le Kotlin n'a jamais été compilé : un premier `eas build` est nécessaire.
- Checklist de validation sur appareil réel (§10 du plan) : épinglage, reprise depuis une autre app, écran verrouillé, app tuée, Doze.
- Validation d'une série par les boutons de volume (nécessite un config plugin patchant `MainActivity`).
- Export / import JSON, courbes de progression (`progressionSeries` existe, l'écran non), E2E Maestro.
