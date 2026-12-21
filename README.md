# FlowState X

A local-first post planner for X. Write drafts, plan a date and time, copy the text to X, and mark it posted yourself. There is no account connection, automatic publishing, or AI API.

## Run on your computer

Requires Python 3 to serve the files and Node.js 20+ to run tests.

    npm start
    # Open http://127.0.0.1:8000
    npm test

There are no package dependencies to install. The app must be served over HTTP(S), not opened as a local HTML file.

## Use the planner

1. Write a draft. For a planned post, pick a date and time in your device’s local time.
2. Copy the post and paste it into X when you are ready. Use **Mark posted** to track it here. The planner does not send anything or provide reminders.
3. Use **Download backup** to save the full post list as JSON. **Import backup** adds posts that have new IDs and leaves current entries as they are.

Data is stored in the current browser profile and site origin, not synced between devices. Back up before clearing browser storage. Backups contain your post text in plain JSON, so keep them somewhere private. Old PostFlow browser drafts can be read on the same origin; old auto-post settings are ignored.

## Hosting

Serve the `public/` directory from a static host. Vercel is configured to serve `public/` only. Automatic Vercel deployment is disabled on the review branch. No secrets or environment variables are needed. This planner version does not expose the former OAuth, posting, ideas, or trends routes.
