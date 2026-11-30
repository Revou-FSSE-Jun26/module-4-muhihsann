# Screenshots

Screenshots for the main README.

| File | Shows |
|---|---|
| `login.png`, `register.png` | Login and Register |
| `dashboard.png` | Dashboard with stat cards and boards |
| `board-detail.png` | Board with columns and cards |
| `drag.png` | A card being dragged between columns |
| `card-modal.png` | Card details with comments |
| `members.png`, `analytics.png` | Board members and board analytics |
| `notification-bell.png` | Notification bell with unread notifications |
| `my-tasks.png` | My Tasks |
| `activity.png`, `calendar.png`, `notes.png`, `companies.png` | The other sidebar pages |
| `timeline.png` | A board's Timeline tab |
| `search.png` | Ctrl+K search |
| `profile.png`, `settings.png`, `help.png` | Profile, Settings, Help Center |
| `mobile.png` | The app on a phone-sized screen |
| `postman-blueprints.png` | Every blueprint folder in the Newman run against the live API |
| `postman-newman-run.png` | The Postman collection run with Newman (htmlextra report) against the live API |
| `postman-runner.png` | Postman Collection Runner against the live API, taken in the Postman app |
| `playwright-report.png` | Playwright report against the live app |

## How they're taken

- From a production build (`npm run build` + `npm run start`) connected to the live API, not the dev server, so there is no dev overlay. They are retaken from the Vercel URL once the frontend is deployed.
- Signed in as a normal-looking account, on boards with realistic work. No test accounts or test boards in view.
- Plain captures at a normal browser size (1440×900), and phone shots from the browser's device mode. No frames, labels, or notes drawn on them.
- No leftover toasts or hover states unless the shot is about them.
