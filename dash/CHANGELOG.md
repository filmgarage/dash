# DASH changelog

## 0.12.5 (contract 10.0)

Changes since 0.12.4: repository brought up to date with the released App code.

### App
- The repository now contains the complete App code and tests for 0.12.1 to 0.12.4. Version 0.12.4 was tagged in the
  repository, but some App code, tests and fonts were missing from it.
- Media players send their track, artist, volume and artwork marker to the viewer (0.12.1).
- The viewer's assets are served on the screen port under `/dash/assets/`, so the fonts load on the screens (0.12.1).
- Saved App settings are applied on start (0.12.2).
- Regular and italic WOFF2 fonts with their OFL licences are in `app/ui/assets/fonts`.
- `docs/CONTRACT.md` has the section for 0.12.1, and `docs/ROADMAP.md` is added.
- "add-on" is replaced by "App" in the code comments.
- No change to the editor or the viewer: they are the same as in 0.12.4 (editor 3.2, viewer 40).
- App version raised to 0.12.5. Contract 10.0 is unchanged.
