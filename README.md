# Ballot Live 1.0

A simple school election website with a host panel, presentation screen, QR code and mobile ballot. No build step.

## Fast preview (local only)

Open the folder in a terminal and run:

    python3 -m http.server 8000

Visit http://localhost:8000. Create an election and open the presentation. Open the ballot in another tab, vote, then refresh the ballot to check duplicate protection. The demo uses browser storage: all tabs on the same browser share one vote. It does not accept votes from other phones. The QR generator is included locally.

## Connect real voting

1. Create a project at https://console.firebase.google.com/.
2. Register a Web app (the </> icon), and copy its Firebase web configuration into firebase-config.js. Include the Realtime Database URL (see step 4).
3. In Authentication > Sign-in method, enable Anonymous sign-in.
4. In Realtime Database, create a database in locked mode. Copy its database URL into firebase-config.js, and publish the entire contents of database.rules.json in the Rules tab. Never use public test-mode rules.
5. Create a new GitHub repository and upload the contents of this folder (not the containing folder). In Settings > Pages, deploy from the main branch and / (root).
6. Open the GitHub Pages HTTPS URL. If Firebase Authentication requires an authorized domain, add your Pages hostname in Firebase Authentication > Settings > Authorized domains.
7. Create an election. Open the presentation on the same browser. Scan the QR from a second device and submit a test vote. Test a duplicate by reloading the same ballot and by opening a new tab on that device.

The Firebase configuration is public client configuration; do not put service-account files, private keys or administrator credentials in the repository.

## Use

- Type a title and two to eight choices. Yes/no polls can use two options.
- Start voting, open presentation, and display the QR code on a projector.
- Hide or reveal results; the presentation updates automatically. Individual ballots are not readable by other voters. The host can see pseudonymous ballot records in Firebase.
- Close or reopen voting. A previous vote remains final even after reopening.
- Use Resume last election to reopen the host panel on the same browser.
- Keep the host browser profile and Firebase authentication data. Losing that anonymous identity loses access to its election controls. Do not clear browser storage before the election ends.
- Create an entirely new election to reset votes.

## Security and scope

Firebase anonymous authentication persists in the browser. Database rules allow a ballot only at the authenticated user's own UID, only once and only while voting is open. Candidate IDs are validated against the actual election. Other voters cannot list ballot records. A local browser marker provides extra duplicate protection in the current browser.

This is **one vote per anonymous browser identity**, not a guarantee of one vote per student or physical device. Private browsing, a different browser/device, or clearing site data can bypass this protection. Do not rely on it alone for a high-stakes election. No voter names or student IDs are collected. The host can read pseudonymous ballots; this is not a cryptographically anonymous election.

The first version supports single-choice ballots, including yes/no, in English. Multiple-choice and ranking are not included in this streamlined version.

Internet access and a working Firebase project are required for cross-device voting. The Firebase SDK is loaded from its CDN. The QR generator is included locally. Check those services and test from real phones before an assembly.

## Testing status

JavaScript syntax, QR encoding and rules JSON are checked locally. A local browser test was blocked because the browser executable was missing. The Firebase rules have not been deployed or tested against a live Firebase project; run the cross-device test in step 7 before relying on it.
