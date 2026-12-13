# Draft: security rules and migration (NOT deployed, NOT run)

Nothing here touches Firebase. Files:
- `database.rules.proposed.json`: new layout rules. Old roots stay open at the bottom so the live app keeps working until it is switched.
- `../scripts/migrate-copy.mjs`: copies old data to the new layout (dry run by default). Old data is never deleted.

## New layout
| Path | What | Who writes | Who reads |
|---|---|---|---|
| `games/{ownerUid}/{gameId}` | a saved quiz or activity (`type: 'quiz' \| 'quest'`) | its owner (real account) | owner, admin |
| `pins/{pin}` | `{ ownerUid, gameId, type, title }` so a guest can find the game by PIN | owner | anyone |
| `events/{pin}` | one live run: `meta`, `host`, `players`, `progress`, `votes` | see below | signed-in (guests are anonymous) |
| `users/{uid}` | profile | the user | user, admin |

Event rules: only the owner writes `meta` and `host`; a player writes only their own `players/{uid}`; a team writes only `progress/{groupId}` of the group they joined; votes only under own id.

## Needs before switching on
1. Firebase console > Authentication > Sign-in method: enable Email/Password, Google, Anonymous.
2. Admin claim: set `admin: true` on inna's account (one-time Admin SDK call, script to be added when needed).
3. Switch `src/data/paths.js` + join flow to the new layout (next step), then run the migration, then deploy rules.
4. Storage rules: paths must carry `ownerUid` (Storage rules cannot read the database). Not drafted yet.
