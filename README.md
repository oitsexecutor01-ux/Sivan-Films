# Sivan Films React project

Export of the current Sivan Films source, organised with separate frontend and backend folders.

## Live website

- Website: https://sivan-films.onrender.com
- Admin: https://sivan-films.onrender.com/admin

## Requirements
Node.js 24 LTS or later and npm. The backend uses Node's built-in SQLite module. SQLite may display an experimental warning depending on your Node version.

## Run locally
1. Open a terminal in `frontend` and run `npm install`, then `npm run build`.
2. Copy `backend/.env.example` to `backend/.env`.
3. Set your admin email and a unique password of at least 12 characters. The example password is deliberately rejected.
4. Open a terminal in `backend` and run `npm start`.
5. Visit http://localhost:4000 and http://localhost:4000/admin.

For frontend development, keep the backend running and run `npm run dev` inside frontend. Visit the Vite address. API requests proxy to port 4000.

## Structure
Frontend src contains assets, components, context, pages, routes, services and utils, plus App.jsx, App.css, index.css and main.jsx. Backend src contains config, controllers, middleware, models, routes, services and utils, plus server.js.

The original Three.js experience remains intact in frontend/public/app.js with its original assets. React mounts its existing markup and starts the scene from the Studio page. The admin interface is a React component. Three.js render-loop code remains imperative to preserve the existing experience. Some admin code remains TypeScript/TSX, supported by Vite and Node 24.

The independent backend replaces ChatGPT-hosted admin authentication and Cloudflare D1 with a password login, six-hour sessions and SQLite. This package contains the repository's default content, not a dump of the live production database. To transfer live CMS edits, download a draft backup in the existing admin panel and use its values in backend/src/config/default-content.json BEFORE the first backend launch. Once created, the SQLite database is the content authority.

Video source URLs configured in the content may reference external hosts. Internet access and permission to use those media remain necessary. Local assets and the existing Three.js licence files are included. No Firebase setup is required.

## Production
Build the frontend, run the backend behind an HTTPS reverse proxy, set NODE_ENV=production, persist backend/data and back it up. Set correct origin and Host forwarding on your proxy. Admin credentials belong in environment configuration and must not be committed. Keep only required ports accessible.

Original source snapshot is included under original-source for reference. It excludes Git history, environment secrets and dependencies. The live website has not been changed by this export.

## Meta Quest VR

Open the HTTPS website in Meta Quest Browser, enter the studio, then select **Enter VR** and allow immersive VR. The button is shown only when the browser reports immersive VR support. Use Quest Touch controllers:

- Left thumbstick: walk; right thumbstick: 30-degree snap turn.
- Trigger: select a room/menu button or point down at a clear floor area to teleport (green ring). Teleport paths respect the studio collision map.
- Grip: open/close the floating room directory. It opens automatically on entry.
- Room directory: jump to a room, reception, or garden; choose Exit VR to return to the browser.
- Selecting existing scene displays exits VR before opening their browser-based details.

VR uses floor-relative head tracking and reduced rendering cost (no realtime shadows). Hand tracking is not implemented. Real Quest 3 visual quality, controller mapping, frame rate, and comfort still require testing on the headset. Physical movement follows headset tracking; use your Quest boundary to stay within your real play area.

## Service category image uploads

In Admin → Service categories, choose **Upload images from computer** inside a category. You can select multiple JPG, PNG, WebP or GIF files (10 MB per file, 50 images per category). Uploaded images appear in the draft gallery. Click **Save draft**, preview, then **Publish changes** to show them publicly. Existing image URL entry remains available. Removing a gallery entry does not delete the original Cloudinary asset; uploads remain in Cloudinary even if you discard the draft.

Configure `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` in `backend/.env` locally and in the backend host environment for production, then restart the backend. Alternatively set a complete `CLOUDINARY_URL`. Keep credentials on the backend only. The authenticated upload endpoint sends images to Cloudinary using a server-generated signature ([Cloudinary upload documentation](https://cloudinary.com/documentation/upload_images)). Assets use the `sivan-films/services` folder. No unsigned upload preset is needed.

Run backend checks with `node --test backend/tests/*.test.js` and build with `npm run build --prefix frontend`.

## Careers

The public navigation opens `/careers`. Applicants can submit role, contact details, experience, availability, motivation, optional work link and creative-role answers, plus a PDF resume (5 MB maximum). Signed-in administrators can review applications in Admin → Careers and download resumes. Applications and PDF bytes are stored together in one database row; they do not enter public content APIs or static assets.

For production, create a Neon PostgreSQL project and copy its **pooled** connection string into Render's backend environment variable `CAREERS_DATABASE_URL`. Keep the value private: do not add it to Git, frontend variables, logs, or chat. Use `sslmode=verify-full` in the connection string. Set `NODE_ENV=production` so admin cookies use the Secure attribute. Render's built-in `RENDER=true` also prevents Careers from falling back to SQLite if `NODE_ENV` is omitted. The backend creates the Careers table on its first database request. If the connection string is missing, invalid, or Neon is unavailable, Careers submission and admin review return HTTP 503; no application is accepted into temporary Render storage. Install backend dependencies during the Render build (`npm ci --prefix backend`) as well as the existing frontend build. Check the live form and admin review with a disposable test application only after the Neon connection is configured.

Without `CAREERS_DATABASE_URL` in local development, Careers continues using `backend/data/studio.sqlite`. Existing local applications remain there and are **not** automatically copied to Neon. If any real applications need to move, export/import them securely before using Neon as their source of record, including the PDF bytes, and verify the counts and downloads. The rest of the studio's SQLite content and admin sessions are unchanged; on Render Free, that existing local data remains temporary. Review the editable public Privacy Policy before launch so its retention and applicant-data wording matches your organisation's policy.
