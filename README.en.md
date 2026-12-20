# WorshipStage HK v1.2.0

A free, ad-free, local-first **iPad church projection** WebApp/PWA for small Hong Kong churches, fellowships and Sunday schools: pick scripture / lyrics / slides → preview → project, in three steps. A replacement for the end-of-life Limelight App (Ocean Reef Studios, last v3.2.4 / 2017); the public brand does not use the Limelight name (trademark risk).

## Name (decided)
**敬拜投影台 WorshipStage HK** — chosen by Kenny on 2026-12-20 (not the originally recommended name). Trademark/domain/social accounts not yet checked; check before public release.

## Features
Simple mode with big text and buttons (scripture, lyrics, slides, import centre, instant message, project); advanced mode adds media library, service list, stage screen, data/cloud and AI. Scripture search by Chinese book name/abbreviation (約3:16-18, 詩23); built-in full Bible: Chinese Union Version 1919 (Traditional) all 66 books + World English Bible full text (both public domain, lazy per-book loading, offline cache; book/chapter/verse pickers) — import other translations with four templates (quick paste / verse-by-verse / CSV / sermon list) into a verse library with an import check report. Lyrics .txt import, tags/key/BPM library with filters, [Chorus] jump, chord transpose + capo (stage screen follows), bilingual lines, automatic CCLI usage log with CSV report and streaming-licence reminder, announcement carousel with background music, countdown to start time. Slide editor: templates, draggable text/image boxes, shapes, layers, undo/redo, PNG/print-PDF/JSON export. Import centre: Canva public-link embed (strict canva.com/design validation, needs internet, design becomes public; most reliable route is downloading PDF/PNG/MP4 from Canva), direct .pptx import (bundled JSZip, on-device text/image/notes parsing into editable slides with a fidelity report; old .ppt unsupported), .key preview PDF/cover extraction, video (trim, subtitles, background video), photo albums, on-device PDF page picking (bundled PDF.js, Apache-2.0; JSZip MIT-elected). Preview/Live separation with Take, stage screen with chords/notes, output aspect/fill/safe-margin/test pattern. Drive/OneDrive instant layer via the file picker; advanced layer with your own OAuth Client ID. Optional AI, up to 5 slots, keys stay on device. Trilingual UI (Traditional/Simplified/English), offline PWA, no ads, no tracking.

## Honest limits
No claim of full PowerPoint/Keynote compatibility (.pptx import restores text boxes/images/notes; animations/SmartArt/charts may differ — export PDF for exact layout). NDI/SDI and native dual-screen control are not possible in a web app. Real iPad AirPlay/HDMI, real projector, real AI keys, real cloud sign-in and trademark search are not yet verified.

## Licence
MIT, free for anyone. PDF.js is Apache-2.0. Scripture licensing: see `docs/授權來源.md`.
