# BlendIQ Booking — Next.js

This is the standalone Next.js + shadcn/ui booking project. It was copied from the Next.js migration in the sibling `qbg-booking` Flutter project and runs independently of that project.

## Run locally

Requires Node.js **22+** and npm. Dependencies are pinned in `package-lock.json`.

```sh
cd /Users/dev/Documents/GitHub/qbg-booking-nextjs
npm ci
# Only when .env.local is missing:
cp .env.example .env.local
```

The existing `.env.local` configuration was copied with this project. For a fresh checkout, set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in `.env.local` using your Supabase project’s API settings. Use the anonymous/publishable client key for the `NEXT_PUBLIC_` setting. Booking requests, schedule blocks, and photo uploads also need the server-only `SUPABASE_SECRET_KEY` described below, and booking requests need the [identity migration](#booking-requests-and-identities).

```sh
npm run dev
```

Open [localhost:3000](http://localhost:3000).

For an isolated preview without database access:

```sh
npm run dev:demo
```

Enter **jane-doe**, or open [/jane-doe](http://localhost:3000/jane-doe). The demo uses the Flutter test profile and services. Requests return a sample confirmation and never write to Supabase. To see a look, add its name: [/jane-doe-luxe](http://localhost:3000/jane-doe-luxe), or `/jane-doe-luxe-dark` for its dark theme. A banner identifies demo mode. Restart after changing environment settings; `NEXT_PUBLIC_` values are also embedded at build time.

## Features and routes

| Route                                                  | Behavior                                                                                                                                          |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`                                                    | Manual stylist lookup. `/?slug=jane-doe` redirects to the profile.                                                                                |
| `/:slug`                                               | Stylist profile, bio, avatar, phone, email, and location.                                                                                         |
| `/book/:slug`                                          | Service → date and time → client details → review. `?photo=` starts from a portfolio photo.                                                       |
| `/book/:slug/confirmation`                             | Request receipt, including a short booking reference.                                                                                             |
| `GET /api/stylists/:slug/availability?date=YYYY-MM-DD` | Busy start/end times only; no client contact details.                                                                                             |
| `POST /api/bookings`                                   | Validates details and consent, resolves the stylist's active service, rechecks availability, and saves the request with the requester's identity. |
| `POST /api/bookings/:id/images`                        | Attaches one validated photo using the appointment-scoped upload token issued with a new booking.                                                 |

The interface uses official shadcn/ui components (Base UI) and Tailwind CSS 4. Each stylist's `BookingProfiles.theme` (`light` or `dark`) controls the profile, booking flow, and confirmation page. Light mode uses a soft gray background with lighter cards; dark mode uses a near-black background with slightly lighter cards. `BookingProfiles.accent_color` accepts a three- or six-digit hex color (including `#`) and colors buttons, icons, selections, and focus rings. Button labels automatically use black or white for contrast. Missing or invalid themes fall back to dark mode; missing or invalid accents use a default BlendIQ accent suited to the selected theme. Profile settings are rendered on the server and take precedence over browser preferences or previously saved themes. The appointment overview and sticky action bar adapt for smaller screens. Keyboard-accessible native radio inputs select services and times.

`BookingProfiles.look` is a complete style: `classic`, `soft`, `editorial`, `luxe`, `bold` or `natural`. Each has its own fonts, corners, background and buttons, in both themes, and the accent color works on all of them. `src/app/looks.css` draws them, and `src/app/fonts.ts` loads their fonts, which browsers only download for the look they show. Classic is the plain components. Missing and unknown looks are Classic too.

The header shows the stylist's logo (`logo_url`, a path in the `BookingProfiles` bucket) or name. Stylists can also write their own `welcome_line`, `tagline`, `book_label` and `confirmation_note`; `pageWording` in `src/lib/looks.ts` has the words used without them. The note is shown below the sentence that says the request still needs confirming, never instead of it. “Powered by BlendIQ” is left out for `hide_blendiq_credit`, but only while the stylist has Pro. These columns come from the app's `20261228233000_booking_looks.sql`. Until it's applied, pages keep working with the Classic look.

`PortfolioPhotos`, from the app's `20261228234000_booking_portfolio.sql`, has the stylist's work: a before and after, or an after alone. `getPortfolio` reads it with the server-only key and selects only what the page shows, because the table also says which client each photo is of. The files are public copies in the `BookingProfiles` bucket. **Book this look** opens `/book/:slug?photo=<id>` with the photo's service chosen, and puts which photo they liked in the notes, where the client can change it before sending. A photo that has been taken down, or whose service isn't offered any more, starts an ordinary booking. If the photos can't be read, the page is shown without them. The demo's photos are recolored hair swatches in `public/demo`.

Services are in the stylist's order (`BookingServices.position`), then by name for any they haven't placed. Each can have a photo (`image_url`, a path in the `BookingProfiles` bucket) and a **Most loved** tag (`is_featured`). With `price_is_from`, the price is where it starts: use `servicePrice` wherever a service's price is shown, so it always says "from". The totals then say "Starting price" instead, and the request is saved with that price for the stylist to confirm. These columns come from the app's `20261228235000_booking_service_menu.sql`. Without them, services are in order of name.

Stylists can show their punch cards, such as “After 9 visits, get a free service”, under the booking button. `getPunchCards` asks the app's `punch_card_offers` function, from `20261230150000_punch_cards.sql`, with the server-only key. It answers with the offers alone, never who has one. Visits are counted in the app, so there's nothing for a client to do here. `punchCardOffer` in `src/lib/punch-cards.ts` writes the sentence the way the app does, so change both together. Until the migration is applied, or if they can't be read, the page is shown without them.

Details remain intact when moving between steps. Required fields are first name, last name, email, and a 10-digit US phone number. Phone numbers format as you type, with an optional `+1` country code, and are saved in international format (`+15551234567`). Notes are optional; explicit SMS consent is required before sending. Failed availability checks block progression and offer retry. Failed submissions retain the request for retry, and a retry of an unchanged request reuses its request key so it never saves a second booking. Confirmation data is stored in this tab's `sessionStorage` so refresh works; opening a confirmation in another browser/tab offers a path to start booking.

## Optional appointment photos

The details step includes optional **Inspo photo** and **Selfie** uploads with drag and drop, keyboard-accessible file selection, previews, replacement, and removal. Either, both, or neither can be attached. JPG, PNG, and WebP files are supported; HEIC must be converted first. The browser turns each one into a JPG of up to 3200 pixels before it's sent (`src/lib/prepare-photo.ts`), so photos of any usual size work, and where they were taken isn't sent. What's sent can be up to **4 MB**. Selected files stay in memory when moving between steps, and appear on review. They upload only after the appointment is requested.

Selfies offer **Choose file** and **Take photo**. The camera option requests the front-facing camera, shows a live preview, and saves a captured photo as JPG. Cancelling keeps any previously selected selfie. Camera tracks stop when capturing, cancelling, or leaving the details step, including when a pending permission request resolves after leaving. [Browser camera access](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia) requires permission and HTTPS (or localhost); unavailable or blocked cameras offer file selection instead.

Before enabling live uploads:

1. The Blend IQ project already has the **private** `RequestImages` bucket. On another Supabase project, create it under **Storage** with public access off, a 4 MB file limit, and the types `image/jpeg`, `image/png`, and `image/webp`.
2. Set `SUPABASE_SECRET_KEY` in `.env.local` and the deployed server environment. A legacy `SUPABASE_SERVICE_ROLE_KEY` is also supported. Never prefix this key with `NEXT_PUBLIC_`. The privileged key is used only in server-only modules, for photo uploads, busy times, private settings (schedule blocks and social links), and booking requests. Public reads (profiles, services, and availability) continue using the public key, which has no access to `Appointments`.
3. Keep `RequestImages` free of public/anonymous read or write policies, including broad existing policies on `storage.objects`. A private bucket still permits access through matching RLS policies. For stylist access, use an authenticated policy scoped to appointment ownership, or authorize the stylist on a server and generate a short-lived signed download URL. This booking app does not expose a public photo-reading endpoint.

To troubleshoot **“Photo uploads are unavailable right now”**, run:

```sh
npm run check:uploads
```

This read-only check loads the same `.env*` files as Next.js and checks the server key, bucket visibility, file size limit, and supported formats. It never prints keys, uploads photos, or creates appointments. That error appears before an appointment is inserted; the Next.js terminal also records the storage check that failed.

If the key is missing, open your project's **Settings → API Keys** in Supabase and copy a secret key into `.env.local` as `SUPABASE_SECRET_KEY=sb_secret_...`. The existing anonymous/public key cannot replace it. Restart Next.js after changing the environment. For a deployment, set the same server-only variable in the hosting environment and redeploy. If the bucket is missing or has incompatible settings, correct it as described above, then run the check again. A passing check confirms configuration access; an actual photo upload still needs to be verified.

Objects are organized as `RequestImages/<appointment-id>/inspo/<upload-id>.jpg` and `RequestImages/<appointment-id>/selfie/<upload-id>.jpg` (or `.png`/`.webp`). Supabase creates these virtual folders from the paths. The appointment ID links the photos to the existing appointment without extra appointment columns; list the appointment's `inspo` and `selfie` prefixes to find them. The receipt stores bucket-relative paths, never public URLs or expiring download URLs. Object metadata also records `appointment_id` and `kind`. Original filenames are not included in storage paths.

The booking endpoint checks storage configuration before creating an appointment with photos. It issues a signed upload token valid for one hour, restricted to that appointment and the selected photo kinds and formats. The photo endpoint checks the token, request size, MIME type, and file signature. Stable object paths make upload retries safe. If an upload fails, review explains that the appointment is already requested and offers **Retry photos** or **Continue without remaining photos**; retrying never inserts another appointment, and already attached photos are retained. The receipt is saved as soon as the booking succeeds. Selected files and upload permission are not persisted across page reloads; opening the confirmation page still shows the saved booking and successfully attached photos.

Demo mode exercises the same selection, validation, authorization, retry, and confirmation flow without storing photos or appointments. Live storage needs the setup above and is not exercised by local tests. See [Supabase bucket privacy](https://supabase.com/docs/guides/storage/buckets/fundamentals) and [server API keys](https://supabase.com/docs/guides/api/api-keys).

## Data compatibility

The repository uses the existing `BookingProfiles`, `BookingServices`, `Availability`, `Appointments`, `ScheduleBlocks`, `SocialLinks`, and `SocialPlatforms` tables. IDs returned as numbers are normalized to strings. Availability uses the existing Monday=0 through Sunday=6 convention. Cancelled appointments and denied requests don't block slots; a request holds its time until it's answered. Appointments are matched by the stylist's `user_id` as well as the link, so visits booked before the stylist had a link still count.

A page shows only what belongs to the link's owner: services, hours, and social links must match `BookingProfiles.user_id`, not just the slug. The app creates a profile with its link before the stylist fills in anything else, so a missing `display_name` falls back to the link's words (`jane-doe` becomes Jane Doe).

Every BlendIQ plan has online booking. What the plan adds comes from the database's `plan_tier` function, through `planFeatures` in `repository.ts`: with Pro, which Teams includes, they take a waitlist and BlendIQ texts their clients. Clients of other stylists are told to expect an email or a text from the stylist, and aren't asked to agree to automatic texts. If the plan can't be read, everything stays on. Deploy this after the app version that opens booking requests on Free (see `plans-rollout.md` in the app's `supabase/operations`).

Stylists can limit how soon and how far ahead clients book (`min_notice_hours` and `max_days_ahead`). The site hides those days and times and says why. The database refuses them too, in the `enforce_online_booking_limits` trigger from the app's `20261227200000_salon_time_zone.sql`, so keep `bookingWindow` in `booking.ts` the same as that trigger.

When `BookingProfiles` has a location, the stylist page and confirmation show a Google Maps embed (no API key required) and a **Get directions** button. iPhone and iPad open Apple Maps directions, Android hands the Google Maps link to the Maps app, and desktop browsers open Google Maps directions in a new tab.

When a chosen day has no times left, the visitor can join the stylist's waitlist. `POST /api/waitlist` saves a row in the private `Waitlist` table with the server-only key, using `BookingProfiles.user_id` as its owner and `source = 'online'`. It needs the Blend IQ migration `20261211130450_waitlist.sql`; without it, joining fails and nothing is saved. Retrying with the same `request_key`, or joining again with the same phone for the same day, adds nothing. No client record is created: the stylist sees the entry in the app and decides whom to contact or book.

Pro stylists can have BlendIQ text the waitlist when a time opens up (the `texts_waitlist` function, from `20261228230000_waitlist_texts.sql`). Only then does the form ask for consent, unticked and optional, and save it as `texts_agreed_at`. Joining alone is never consent. If the setting can’t be read, nobody is asked. The database matches and queues those texts itself.

Social profiles appear on the stylist page and in the booking overview. Links are scoped by `SocialLinks.stylist_slug`, with platform names joined from `SocialPlatforms` through `platform_id`. The destination is the stylist's configured `SocialLinks.link`, not the platform's generic URL. Store complete HTTP(S) profile URLs; incomplete entries and other URL schemes are omitted. Links open in a new tab to preserve the booking. Empty or inaccessible social profiles do not prevent booking. Both tables must allow the app's anonymous connection to read the intended public records. Demo mode includes sample Instagram and Facebook links.

Schedule blocks are scoped by `ScheduleBlocks.user_id = BookingProfiles.user_id`. A non-null `date` makes a block apply only on that date. Otherwise, `is_daily` applies every day, and `is_weekly` applies to the comma-separated `days_of_week` values (Monday=0 through Sunday=6). Matching blocks are returned as busy time ranges without exposing user IDs or recurrence records. Both the date picker and the server's pre-insert check exclude any appointment that overlaps a block, including services that start before a block and run into it. A service can end exactly when a block starts or begin exactly when it ends. A block that ends at or before its start time (for example `18:00`–`00:00`) runs through midnight. Blocks are private settings, so they are read with the server-only `SUPABASE_SECRET_KEY` (or `SUPABASE_SERVICE_ROLE_KEY`); the anonymous key is hidden from them by row-level security and would return no blocks. A failed block lookup prevents booking until availability can be checked again. Demo mode includes a daily noon–1 PM block.

The `Appointments` primary key is `appointment_id`. The repository returns it as `id` in the booking receipt and uses that same value for photo paths and upload permission. Save failures log their database code and HTTP status in the Next.js terminal without client details.

### Booking requests and identities

Each request is saved with a Blend IQ identity, so the main app can approve or deny it and send the matching text. The Blend IQ database already has `supabase/migrations/20261118120100_online_booking_identities.sql`. On another database, apply it after the app's `20261117120000_client_identities.sql`. The app's project keeps the same file under the same name in `blend_iq/supabase/migrations/`; change both together. It adds the `request_online_booking` function and a private `booking_private` schema, and changes no existing table.

`POST /api/bookings` calls `request_online_booking` with the server-only key. Anonymous visitors cannot write identities (their row-level security allows only the signed-in stylist), and the function can be executed only by the service role. In one transaction it:

1. Looks up the stylist's `user_id` from `BookingProfiles` by slug.
2. Reuses one of that stylist's `Identities` when exactly one clearly is the requester: the same name and phone (or the same email when that identity has no phone on file), or a compatible name (`Alex`/`Alexander`) with the same phone _and_ email. Names alone, ties, and people who share a phone or email under a different name get a new identity with `is_client: false`, and the stylist can merge duplicates in the app. It never links another stylist's identity.
3. Makes sure the identity has one `IdentityContacts`, `IdentityPreferences`, and `IdentitySMSConsent` row. New identities get the phone and email, preferences `send_creation`/`send_cancellation`/`send_reminder` set to `false` with `reminder_lead` 0, and `consent_status` from the requester's opt-in (`updated_at` is set when consent is given). Reused identities keep their names, `is_client`, preferences, and contact details; only a missing phone or email is filled in. A recorded opt-out stays until the requester opts in again, and not opting in on a request never revokes consent. Consent is never recorded without a phone number. The site's form requires the opt-in, so every request it sends records consent; the function still handles requests without it.
4. Inserts the appointment with `identity_id`, the stylist's `user_id`, `stylist_slug`, `is_online_booking: true`, `status: "requested"`, `client_name`, `client_phone` (the same `+1…` number as the contact), `client_email`, `services`, `appointment_date`, `appointment_start_time`, `appointment_end_time`, `notes`, and `price`. Service price, duration, and name are resolved on the server; dates are local `YYYY-MM-DD` and times are 24-hour.

The browser sends a random request key with each request and repeats it only when retrying after a server error or lost response. The function stores keys in `booking_private.request_keys`, outside the API, and returns the saved appointment for a repeated key; a key reused for different details is refused (HTTP 409). Matching for the same phone or email runs one request at a time, so simultaneous submissions can't create two identities. Any failure rolls back the whole request.

The site never sends texts or writes `ReminderJobs`. The stylist's existing push notification for new requests still fires. When the stylist approves, the app reuses `Appointments.identity_id`, marks the identity as a client, and queues the approved text; when the stylist denies, it queues the denied text and leaves `is_client` alone. Both texts require `IdentitySMSConsent.consent_status` and an appointment phone matching `IdentityContacts.phone`.

Database tests run the real migration in [PGlite](https://pglite.dev) against `tests/fixtures/identity-schema.sql`, a copy of the deployed identity tables and policies. Keep it in step with the app's schema.

Availability now excludes any overlap with an existing appointment and requires the entire service to fit within a working window. Dates and times are the salon's. Its time zone is `UserSettings.time_zone`, which the app saves and `getProfile` reads with the server key. Today, same-day times, booking limits and the waitlist are all on that clock (`salonNow` and `bookingWindow` in `booking.ts`). Until the app has saved one, the browser's time zone stands in, and limits use the older `BookingProfiles.utc_offset_minutes`.

The server rechecks availability before saving. Two different requesters submitting the same time at the same moment can still both be saved as requests; the stylist approves one. Preventing that would need an overlap check in `request_online_booking` or a database constraint.

## Structure

- `src/app/`: App Router pages, loading/error screens, and API routes.
- `src/components/booking/`: Booking steps and request orchestration.
- `src/components/ui/`: Components generated by the official shadcn CLI.
- `src/lib/looks.ts` and `src/app/looks.css`: The looks a stylist can choose, and the page's wording.
- `src/lib/models.ts`: Shared data types and runtime schemas.
- `src/lib/booking.ts`: Validation, date/time handling, availability, and insert mapping.
- `src/lib/server/repository.ts`: Server-only Supabase access and isolated demo adapter.
- `supabase/migrations/`: Database changes this site needs, to apply through the Blend IQ app's migrations.
- `tests/unit/`: Domain and API regression checks using mocked repositories, plus database tests of the booking function in PGlite.
- `tests/e2e/`: Chrome checks using demo data, including mobile/desktop and profile appearance overriding either browser theme preference.

Add UI components with the standard [shadcn CLI](https://ui.shadcn.com/docs/installation/next):

```sh
npx shadcn@latest add dialog
```

## Validate

```sh
npm run typecheck
npm run lint
npm test
npm run test:e2e
npm run build
```

Browser tests use installed Google Chrome. They build the site in demo mode into `.next/playwright/`, serve it on port **3100**, and stop it afterward. They don't use the dev server, because it reloads the page when it compiles a new route. They never connect to the live database. Screenshots and traces are written to ignored `test-results/` folders. If Chrome is unavailable, install it or change the Playwright project to a locally installed browser.

`npm audit --omit=dev` reports no production dependency vulnerabilities at migration time. The full audit reports upstream `braces` advisories through the ESLint/shadcn development tools; compatible audit fixes do not currently resolve them. Avoid the suggested forced downgrades, which replace the selected framework tooling with incompatible older versions.

## Deploy

Deploy this directory as a separate Next.js application, using `npm ci`, `npm run build`, and `npm start`. Configure the Supabase environment variables, including the server-only `SUPABASE_SECRET_KEY`, and set `NEXT_PUBLIC_DEMO_MODE=false` **before building**. Apply the [booking identity migration](#booking-requests-and-identities) before deploying a version that uses it; until then, booking requests fail and nothing is saved. This app needs a Next.js server/runtime for its API routes; it is not a static Flutter/web export. The sibling Flutter project’s deployment configuration is separate. For Netlify, configure a new site with this project root as its base directory and the Next.js runtime.

No production database writes or deployment are required to validate the migration locally.
