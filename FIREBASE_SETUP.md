# IT CLASH Firebase production setup

1. In Firebase Console, create the **Realtime Database** in locked mode, then paste `database.rules.json` into Rules and publish it. Do not use Test mode.
2. In Authentication, enable **Email/Password** for hosts and **Anonymous** for team/projector sessions.
3. Create the host user in Authentication. Copy its UID, then manually create `/admins/HOST_UID: true` in Realtime Database. Only allow-listed UIDs can manage a game or read answer keys.
4. Deploy this static folder to GitHub Pages. `firebase-config.js` already identifies the IT Clash web app.

`public` contains no answer keys and is readable to authenticated devices. `admin` is host-only. Teams can create only their own zero-score record and one immutable answer for the active question. Scores are written by the host after reveal.

For a strict check-in secret, never put a shared code in browser JavaScript or rules: it is discoverable. Check teams in with the organizer, or add a trusted Cloud Function that verifies a hashed code and issues a custom token.
