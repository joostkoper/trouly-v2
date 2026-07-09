# Wedding Website

## Koppeling aan registry/couple model
- Wedding websites staan in `public.wedding_sites` en koppelen aan `public.registries` via `wedding_sites.registry_id`.
- De eigenaar wordt vastgelegd via `wedding_sites.owner_user_id` (auth user).
- In de app wordt de actieve registry nog steeds bepaald via `registry_members` (owner/editor) en de meest recente registry voor de ingelogde user.

## URL strategie
- Public wedding website: `/w/[slug]`.
- Bestaande registry blijft op `/[slug]` (of fallback `/cadeaulijst/[id]`).
- Share links en preview gebruiken `https://<host>/w/[slug]` zodat bestaande registry-routes niet breken.

## Publish & privacy
- `visibility = 'private'` houdt de site afgeschermd.
- `visibility = 'public'` zet `published_at` automatisch (indien leeg).
- Public route `/w/[slug]` rendert alleen als `visibility = 'public'` en `published_at` niet null is.
- Preview voor owners kan via `/w/[slug]?preview=true` (auth vereist).
- Bij publiceren zonder minimaal welcome-content (namen of datum) verschijnt een confirm modal.

## Manual QA checklist
1) Nieuwe user / bestaande registry: wedding site wordt automatisch aangemaakt met theme + default sections.
2) Builder werkt en laat live preview zien (Design + Content tabs).
3) Reorder en toggles blijven na refresh.
4) Public route werkt alleen na publish (private/unpublished geeft 404).
5) Registry sectie werkt als link of embed zonder edit controls.
