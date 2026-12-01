# Project Context: Eljay Bernaldez Watching Room

- **Slug:** eljay-bernaldez-watching-room
- **Status:** active
- **Owner/contact:** Not specified
- **Last verified:** 2026-11-28
- **Repository/location (non-secret):** `C:\ELGON`
- **Business goal:** Provide a private, PIN-protected media watching library.

## Architecture and technology versions
- Server-rendered Node.js and Express application.
- `server.js` renders pages; `style.css` provides the shared responsive layout.
- `index.html` is a static-host notice, not the application entry point.

## Confirmed requirements
- Display the website name as **Eljay Bernaldez Watching Room**.
- Keep the interface minimal.
- Make all screens usable on smaller viewports.
- Offer both light and dark themes.
- Save the selected theme in a long-lived browser cookie on each device.
- Preserve the server-rendered, script-free page model.

## Assumptions
- Light theme is the default.
- Theme choice persists for up to 400 days per browser/device; cross-device sync is not available without an account or shared preference service.

## Open questions
- None recorded.

## Source of truth and evidence
- Website name and design requirements: user request, 2026-11-28.
- Application structure: `server.js`, `style.css`, and `index.html`, inspected 2026-11-28.
