# Design research for the Skillstair lesson page

Borrowed ideas only. No logo, mascot, text, artwork or code was copied.

## What I could and could not open

| Page | Result |
|---|---|
| Mercor lesson page (the main reference) | **Could not open.** The browser got "Sorry, you have been blocked" from a security service (not a login page). I did not try to get around it and did not click anything. There was also no `reference` folder, so I used your written structure. |
| DataCamp course page, Khan Academy course page | Opened, but the page stayed **blank** in a headless browser. Not used as a picture. |
| Coursera, Codecademy, Brilliant, Duolingo pages | The browser capture ran out of time, so I **did not see them**. Everything below about them comes from the written sources linked here (search-result summaries and the companies' own help or blog pages). I did not guess what the pages look like. |
| Dribbble, Behance, Mobbin, Awwwards | Only listings or nothing readable. Not used. |

Also from the earlier motion job (see `AGENT_LOG.md`): Linear, Mimo, Sololearn and Babbel were viewed as timed screenshots.

## Comparison

| Product | Best idea (source) | What Skillstair uses |
|---|---|---|
| Duolingo | Short, rare celebrations tied to real progress; animation timing matters ([streak milestones](https://blog.duolingo.com/streak-milestone-design-animation), [how the streak builds habit](https://blog.duolingo.com/how-duolingo-streak-builds-habit), [achievement badges](https://blog.duolingo.com/achievement-badges), [UX analysis](https://uxplanet.org/ux-and-gamification-in-duolingo-40d55ee09359)). Unfinished progress keeps pulling people back. | A normal lesson gets only a quiet reward (tick, bar, step). Confetti is saved for a finished module. Progress is always visible. |
| Brilliant | Heavy use of small purposeful animation to motivate ([Rive case study](https://rive.app/blog/how-brilliant-org-motivates-learners-with-rive-animations)). | Every animation says something: tick drawn = saved, padlock opening = unlocked. Plain SVG + CSS instead of big animation files (cheap phones). |
| Khan Academy | Progress is shown in levels, and per unit you can expand to see more ([mastery levels](https://support.khanacademy.org/hc/tr/articles/5548760867853), [course progress](https://support.khanacademy.org/hc/en-us/articles/47078681852045)). | Outline groups lessons by module with a "2/5" count, so progress is visible at two sizes (module and course). |
| Coursera | Outline items turn from their type icon into a check mark when done ([Open edX comparison note](https://openedx.atlassian.net/wiki/spaces/OEPM/pages/3701932042/Coursera+-+March+23)); transcript tied to the video ([learning experience update](https://blog.coursera.org/updates-to-your-learning-experience-on-coursera)); progress tracking ([post](https://blog.coursera.org/new-progress-tracking-features-on-coursera)). | Outline rows: type icon, title, minutes, status. Transcript opens and closes under the video. |
| DataCamp | Immediate, specific feedback on a wrong answer (granular messages cut repeated identical errors a lot, [course quality post](https://www.datacamp.com/blog/how-datacamp-handles-course-quality)); XP is shown per course ([XP and progress](https://support.datacamp.com/hc/en-us/articles/34043400793495-Understanding-XP-and-Progress-on-DataCamp)); streak freezes ([article](https://support.datacamp.com/hc/en-us/articles/27165027716887-Streak-freezes)). | A wrong answer shows the right answer and a one-line explanation. Retakes are unlimited and never harsh. XP and points are **not** built (see below). |
| Codecademy | Badges for finished courses, and a post-quiz review that shows why an answer is right or wrong ([badges](https://help.codecademy.com/hc/en-us/articles/115003050088-About-Badges-and-Weekly-Targets), [post-quiz review](https://www.codecademy.com/resources/blog/behind-the-build-designing-post-quiz-review), [keep the streak alive](https://www.codecademy.com/resources/blog/keep-the-streak-alive)). | A badge for each finished module, shown in the outline and in a short celebration. A review of every question after each try. |
| Tutor LMS, Absorb LMS (generic course players) | Three parts: a sidebar with progress and check marks, the active lesson highlighted, and the content area ([Tutor LMS guide](https://tutorlms.com/?p=491438)); collapsible chapter navigation ([Absorb course player](https://support.absorblms.com/hc/en-us/articles/52717024289427-The-Course-Player)). | Laptop: outline on the left, own scroll, current lesson highlighted. Phone: outline hidden behind a progress button and shown as a bottom sheet. |
| Quiz feedback guides | Label the learner's answer and the right answer in the feedback ([mobile quiz UX](https://screensdesign.com/articles/mobile-quiz-wrong-answer-feedback-ux/)). | "✓ Right answer" and "✗ Your answer" tags, plus "The right answer is …" in the explanation. |

## By topic

| Topic | Decision |
|---|---|
| Lesson path and progress | Outline with "2 of 13 lessons done", a bar, and a staircase picture with one step per lesson. Percent = done / total × 100, rounded (.5 up). |
| Quiz feedback | Whole quiz marked at once (so answers are not leaked before an attempt). Right answers bounce gently, wrong ones shake softly, every question has an explanation, "You can do it!" on a miss. |
| Animations and celebrations | Tick draws, bar fills, learner dot hops up a step, padlock opens, row lights up. Confetti + badge only when a module is finished, a bigger "top of the stairs" moment when the course is finished. |
| Streaks, points, badges | Streak already exists on Home. Badges are new (per module). **Points/XP not built:** no source shows they help young learners finish, and they add rules to explain. Easy to add later. |
| Phone layout | One column. Sticky top bar with a progress button ("15%"). Bottom bar with Previous / Continue. Outline as a bottom sheet. |
| What brings learners back | Always open where you stopped, a visible next step, a streak, and a reward that feels earned (badge). |

## Staircase theme (original)

Each finished lesson is one step. The outline draws one block per lesson rising to the right; the learner is a dot standing on the newest step. The three "how it works" points use a three-step glyph (1, 2, then 3 steps lit). The module badge is built from the Skillstair blocks, with the orange block landing last. Colours stay deep blue and orange on white.
