# API contract

Implemented by `../server` (NestJS). Enable with `API_MODE=http` and `API_BASE_URL=http://localhost:4000/api`.
Authoritative source: `server/src/interface/http/**` (controllers) and `server/README.md`.

Conventions: JSON, `Authorization: Bearer <token>`, ISO dates. Errors are `{ message, fields? }` with
400 (malformed), 401 (no/invalid session), 403 (wrong role / not your record), 404, 422 (business rule), 429.
The server enforces role scoping; the front only displays.

| Area | Routes |
|---|---|
| Auth | `POST /auth/login`, `POST /auth/register`, `GET /auth/me` |
| Public | `GET /public/agency`, `/public/cities`, `/public/listings` (filters `transaction, cityId, propertyType, priceMin, priceMax, minRooms, minArea, sort, page, pageSize`), `/public/listings/featured`, `/public/listings/by-ids?ids=`, `/public/listings/{slug}`, `/public/listings/{slug}/similar`; `POST /public/listings/{slug}/inquiries` → `{ leadId }` |
| Agents | `GET /agents`, `/agents/{id}` (full for staff, public fields otherwise) |
| Profile | `PUT /me/profile` (any role: name, phone; staff also whatsapp, jobTitle), `POST /me/password` |
| Account | `GET /me/profile`, `/me/favorites`, `PUT/DELETE /me/favorites/{id}`, `GET/POST /me/saved-searches`, `PUT/DELETE /me/saved-searches/{id}`, `GET /me/alerts` |
| Listings | `GET/POST /crm/listings`, `GET /crm/listings/paged?q&status&visibility&transaction&sort=recent|oldest|updated&period=week|month|older3m&page&pageSize` → `Page<Listing>` (pageSize ≤ 100, default 20; out-of-range page clamped), `GET/PUT/DELETE /crm/listings/{id}`, `POST /crm/listings/{id}/publish|unpublish`. Server assigns `id`, `ref`, `slug` on POST. Photos may be sent as `data:` URLs: the server stores them (Cloudinary) and returns/persists only their https URL; photos dropped on PUT or DELETE are removed from storage. 502 if the photo host fails (nothing saved) |
| Leads | `GET/POST /crm/leads`, `GET/PUT /crm/leads/{id}`, `GET/POST /crm/leads/{id}/activities` |
| Agenda | `GET/POST /crm/appointments`, `GET/PATCH /crm/appointments/{id}` (PATCH: `status`, `kind`, `listingId`, `notes` = goal, `report`; a POST with a past `startsAt` is saved as `done`; `listingId` may be `""` except for `kind: "visit"`) |
| Deals | `GET/POST /crm/deals` (POST closes the listing; one deal per lead) |
| Other | `GET /crm/notifications?limit=1..200` (default 12, newest first), `PATCH /crm/notifications/read` (all), `PATCH /crm/notifications/{id}/read` (one; 404 if not the caller's), `GET/PUT /crm/settings/agency` (admin). A public inquiry notifies the listing's agent and every admin. |

Dashboards, matching and agent performance are computed in the front's application layer from these lists.
