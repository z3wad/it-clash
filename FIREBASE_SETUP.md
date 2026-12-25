# Enable real multi-device IT CLASH play

1. Create a Firebase project and register a Web App.
2. Create a Realtime Database.
3. Copy the Firebase Web configuration into `firebase-config.js`.
4. Enable Firebase Authentication (email/password) for organizers.
5. Replace the temporary rules in `database.rules.json` with rules that restrict admin writes to authenticated organizers before production use.
6. Deploy the folder to Firebase Hosting, Netlify, or GitHub Pages.

`localStorage` is a single-browser prototype only. Firebase is required for phones, host laptop, and projector to share the same game.
