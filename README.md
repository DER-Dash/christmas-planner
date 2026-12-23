# Christmas planner

A phone-friendly Christmas planner: cards, gifts, stockings, presents received, menus, shopping and notes.

- No account needed. Everything is saved on the phone.
- Open https://der-dash.github.io/christmas-planner/ and tap **Start my planner**.
- **This repo is public. Never commit names, addresses, backup files, a passcode or a connected link.**

## Google Sheets backup

Optional. It backs lists up automatically and lets two phones share them.

1. Create a blank Google Sheet, then open Extensions > Apps Script.
2. Replace what is there with the contents of `google/Code.gs`.
3. Change `CHANGE-ME` to your own passcode of at least 16 letters and numbers (no spaces or symbols), then save.
4. Choose Deploy > New deployment > Web app. Execute as: Me. Who has access: Anyone. Approve the permissions.
5. Copy the web app address ending in `/exec`.
6. In the planner, open "Back up to your own Google Sheet" and enter the address and passcode.

The planner then offers a private link for a second phone. Anyone with that link can see and change the lists.

## Copyright

© 2026 DER-Dash. All rights reserved. See `LICENSE`.
