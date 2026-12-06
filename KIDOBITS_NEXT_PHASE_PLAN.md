# Kidobits · Next Phase Development Plan

> Updated: 2026-12-06 | Live URL: `https://kidobits.m2igen.com/theme/`

## Completed Foundation
- **Speed Math Interactive Lessons (`theme_math_lessons.html`):** 20 lessons (`Tier 1–4`), One-Line Continuous Whiteboard with Red/Blue digit coloring, Chunked Thai Web Speech API (`<= 80` chars), `🔀 ดูวิธีคิดอีกแบบ (1+1 Strategy)`, `2 ฝึกทำ 10 ข้อ` with Red Auto-Hint on Q1–Q3, Procedural Random Generator (`🔄 สุ่มโจทย์ใหม่` + auto-random on entry), balanced 4-choice positions, and `localStorage` Resume.
- **Speed Math Infinity Mode (`theme_math_infinity.html`):** Standalone adaptive Lv.1–Lv.5 arena with 3 hearts, combo multiplier, high-score tracking, and Leaderboard integration.
- **Curriculum PDF (`/Kidobits_Speed_Math_Lessons_K_to_P6.pdf`):** Full 20-lesson printable PDF guide.
- **Writing Touch & Path Detection:** Stroke-by-stroke SVG path validation (`Coverage >= 62%`, `Precision >= 58%`) in `theme_english_writing.html`, and `touch-action: none` scroll lock in `theme_chinese_writing.html`.
- **Universal Share Pill & OG Tags:** Shared `#kidobitsSharePill` next to Dynamic Island and complete Open Graph / Twitter metadata across all theme pages.
- **Daily Quest (`theme_daily_quest.html`):** Procedural Speed Math generator, `💡 Hint`, and unlimited Bonus Quests.

---

## Next Phase Roadmap

### Phase 1: Cross-Subject Procedural Daily Quest (`theme_daily_quest.html`)
- [x] Add `generateProceduralEnglishQuest(rng)` (`a/an`, `is/am/are`, numbers, opposites, simple SVO grammar).
- [x] Add `generateProceduralChineseQuest(rng)` (Mandarin numbers `1–99`, Pinyin + meaning, everyday phrases).
- [x] Rotate Daily Quest & Bonus Quest across **Speed Math + English + Chinese + Science + Life Skills** with `💡 Hint` support.

### Phase 2: Speed Math Arena 20-Stage Sync (`theme_mathSpeed.html`)
- [x] Add Tier 4 (`ระดับ Master: หลายจำนวน & ขั้นสูง ป.4–ป.6`) covering **Stages 13–20** matching Lessons 13–20 in `theme_math_lessons.html`.
- [x] Extend `generateSingleQuestion(stageNum)` and `STAGES[13..20]` so every Speed Math lesson has a matching timed arena stage.

### Phase 3: One-Line Visual Teaching for English & Chinese
- [x] **English Sentence Builder:** Color-coded `Subject` (Red) + `Verb` (Blue) + `Object` (Green) one-line board + Thai voice explanation.
- [x] **Chinese Radical Breakdown:** Visual radical + phonetic decomposition on a single continuous whiteboard.

### Phase 4: Parent Weekly Learning Report (`theme_profile.html`)
- [x] Summarize weekly strengths, fastest Speed Math topics, and suggested review lessons for parents.
