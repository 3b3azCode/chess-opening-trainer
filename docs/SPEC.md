# Chess Opening Trainer — Full Project Specification

> The original project prompt, written by the project owner and pasted into the Code session on
> 2026-12-17. Saved word for word; only the Markdown formatting (headings, lists, code block) was added.
> The project directory tree in section 18 lost its indentation when it was pasted, so it is kept as a
> flat list. Later decisions that amend this specification (Supabase accounts, Cburnett pieces, Puzzles,
> the Caro-Kann, the free-first positioning, and others) are recorded in CLAUDE.md and
> IMPLEMENTATION_STATUS.md, and take precedence where they differ.

## 1. Role and Objective

Act as a senior full-stack software engineer, software architect, UI/UX engineer, and chess application developer.

Build a complete, functional, production-quality web application dedicated exclusively to chess opening training.

This is not a general chess-playing platform. Its primary purpose is to help players learn, memorize, practice, understand, and master chess openings through structured and interactive training.

The application should initially focus on the Italian Game, while maintaining a scalable architecture that allows additional openings and variations to be introduced without rewriting the core system.

Build the actual application, not just a prototype, static mockup, or implementation guide.

## 2. Technical Stack

Use the following technologies:

- React
- TypeScript with strict type checking
- Vite
- Tailwind CSS
- react-chessboard
- chess.js
- Latest stable full-strength Stockfish engine compiled to WebAssembly
- Web Workers for asynchronous engine execution
- Zustand for shared application state where necessary
- IndexedDB or LocalStorage for persistent user data
- Lucide React for interface icons
- Vitest for unit and integration testing
- Playwright for essential end-to-end testing

Verify package compatibility and current official documentation before installing dependencies.

Use a frontend-first architecture. Do not introduce a backend, authentication system, paid API, or external database unless absolutely necessary.

The entire application must be runnable locally.

## 3. Visual Design and Design System

The visual experience should be strongly inspired by the Chess.com desktop interface.

Prioritize familiarity, usability, clarity, and a professional chess-playing experience.

Avoid generic SaaS dashboard aesthetics.

### Color Palette

Use the following approximate Chess.com-inspired color palette as the initial design tokens:

- Main background: #262421
- Secondary background: #312E2B
- Sidebar background: #21201D
- Elevated surfaces: #3C3935
- Primary accent: #81B64C
- Primary hover: #95C65D
- Light chessboard squares: #EEEED2
- Dark chessboard squares: #769656
- Primary text: #FFFFFF
- Secondary text: #BABABA
- Muted text: #8B8987
- Success: #81B64C
- Warning: #E6A23C
- Error: #E05D55

Define these values as reusable theme tokens instead of hardcoding them throughout the application.

### Visual Requirements

- Dark mode by default.
- Large, visually dominant chessboard.
- Traditional chess piece appearance similar to the classic Chess.com Neo aesthetic.
- Use properly licensed chess piece SVG assets.
- Do not scrape proprietary assets or depend on Chess.com CDN URLs.
- Compact interface controls.
- Subtle shadows and borders.
- Clear visual hierarchy.
- Familiar chess notation typography.
- Minimal visual distractions.
- Smooth and responsive interactions.
- Avoid excessive rounded corners, gradients, glassmorphism, oversized cards, and decorative animations.

The application should feel like a serious chess training tool, not a generic educational website.

## 4. Main Application Layout

Create a desktop-first responsive interface with three primary sections.

### Left Navigation Sidebar

Include:

- Home
- Openings
- Learn
- Practice
- Analysis
- My Progress
- Settings

Support a collapsible sidebar.

### Central Chessboard Workspace

The central workspace must contain:

- A large interactive 8×8 chessboard.
- Opponent information above the board.
- Player information below the board.
- Optional vertical evaluation bar.
- Board coordinates.
- Last-move highlighting.
- Selected-square highlighting.
- Legal-move indicators.
- Check highlighting.
- Captured-piece display.
- Board orientation controls.

The chessboard must maintain a perfect square aspect ratio.

### Right Training Panel

The right panel should contain:

- Current opening name.
- Current variation.
- ECO classification when available.
- Training mode.
- Move history with SAN notation.
- Current training progress.
- Contextual opening explanations.
- Move feedback.
- Engine evaluation when enabled.
- Hint controls.
- Previous and next move controls.
- Restart session button.
- Variation selection.
- Session completion summary.

The right panel must change contextually depending on the selected training mode.

On smaller screens, adapt the layout without making the chessboard unnecessarily small.

## 5. Chessboard Functionality

Implement a fully functional chessboard using react-chessboard and chess.js.

Support:

- Drag-and-drop movement.
- Click-to-select and click-to-move.
- Legal-move validation.
- Castling.
- En passant.
- Pawn promotion with a piece selection dialog.
- Check, checkmate, and stalemate detection.
- FEN loading.
- PGN import and export.
- SAN and UCI move conversion.
- Board flipping.
- Move undo and redo where permitted.
- Move navigation.
- Colored arrows.
- Square highlighting.
- Optional move and capture sound effects.

The chessboard must never allow illegal moves.

Maintain a single authoritative chess game state and avoid inconsistencies between the displayed board, move history, training state, and engine position.

Keep the chess rules layer independent of the presentation layer.

## 6. Full-Strength Stockfish Integration

This is a mandatory requirement.

Do not use Stockfish Lite, a reduced-network version, a weak alternative engine, or a simulated evaluation system.

Use Stockfish 19 Full if a stable and compatible official full-strength WebAssembly build is available. Otherwise, use the latest verified stable full-strength Stockfish WASM build.

Before implementation, verify the engine release, package source, NNUE network, licensing requirements, and browser compatibility.

### Engine Requirements

- Run Stockfish inside a dedicated Web Worker.
- Use the UCI protocol for communication.
- Support full NNUE evaluation.
- Support multithreading when available.
- Support configurable hash memory.
- Support configurable search depth.
- Support configurable analysis time.
- Support MultiPV analysis.
- Display centipawn evaluations.
- Display mate evaluations.
- Return principal variations.
- Identify the best move.
- Support evaluation of alternative legal moves.
- Allow running searches to be cancelled.
- Prevent stale analysis results from affecting newer positions.

Implement a reusable EngineService or equivalent abstraction.

The application must not directly couple React components to the Stockfish worker.

### Default Engine Configuration

Use resource-conscious initial settings:

- Threads: 2 when supported.
- Hash: 64 MB.
- MultiPV: 3 for analysis mode.
- Default analysis depth: 16.
- Deep analysis depth: 22.
- Maximum analysis depth: 30.
- Configurable time limits.
- Full engine strength with no artificial Elo restriction.

Provide adjustable settings for:

- Threads.
- Hash memory.
- Search depth.
- Analysis duration.
- Number of candidate moves.
- Automatic analysis.
- Evaluation bar visibility.

Adapt thread counts and memory limits to available hardware and browser capabilities.

The interface must remain responsive during engine analysis.

### WebAssembly Configuration

Configure Vite and the local server to support the cross-origin isolation required for SharedArrayBuffer and multithreaded WebAssembly, using appropriate COOP and COEP headers.

Load the required engine assets locally.

Do not silently fall back to Stockfish Lite.

If multithreading is unavailable, use a compatible full-strength single-threaded build where available.

If the full engine cannot initialize, show a clear error with a retry option. Opening-book training should remain usable without the engine.

Expose an engine status indicator:

- Loading
- Ready
- Analyzing
- Error

Include Stockfish's required license notices and corresponding source information when distributing engine binaries.

## 7. Opening Repertoire Architecture

The opening trainer must not rely exclusively on Stockfish to decide the opponent's moves.

Create a dedicated Opening Repertoire System.

Stockfish is responsible for position evaluation, alternative move analysis, and tactical feedback.

The repertoire system is responsible for structured opening training, opponent move selection, accepted responses, variation coverage, and training progression.

Represent opening knowledge using a graph or tree-based data model with position-based indexing to support transpositions.

Each position or training node should support:

- Unique identifier.
- Opening identifier.
- Opening name.
- Variation name.
- ECO code.
- Position FEN.
- Side to move.
- Accepted repertoire moves.
- Alternative playable moves.
- Opponent response candidates.
- Child position identifiers.
- Strategic explanations.
- Tactical explanations.
- Training hints.
- Difficulty level.
- Optional move weights.
- Common mistakes.
- Relevant board arrows.
- Relevant highlighted squares.
- Training endpoint.

Use normalized position keys for opening lookup and transpositions while preserving relevant chess state such as castling and en passant rights.

Store opening content separately from application logic.

Use modular JSON or TypeScript data files.

Adding a new opening must not require rewriting the training engine.

## 8. Initial Opening — Italian Game

Implement the Italian Game as the first complete opening module.

Starting sequence:

1. e4 e5
2. Nf3 Nc6
3. Bc4

Initially train the player from White's perspective.

Structure the Italian Game into independent training modules.

### Module 1: Italian Game Fundamentals

Teach:

- Central control.
- Rapid development.
- Bishop placement on c4.
- Pressure on f7.
- Kingside castling.
- Pawn structure.
- Common development priorities.
- Typical middlegame plans.

### Module 2: Giuoco Piano

Starting position:

1. e4 e5
2. Nf3 Nc6
3. Bc4 Bc5

Include:

- Classical c3 and d4 plans.
- Development priorities.
- Central pawn breaks.
- Typical tactical opportunities.
- Common Black responses.

### Module 3: Giuoco Pianissimo

Include representative quiet Italian positions involving:

- d3.
- c3.
- O-O.
- Re1.
- Nbd2.
- Nf1.
- Ng3 when appropriate.
- a4 and h3 when positionally justified.

Teach the purpose of maneuvering, gradual development, kingside preparation, and central expansion.

Do not represent these moves as a universally forced sequence.

### Module 4: Two Knights Defense

Starting position:

1. e4 e5
2. Nf3 Nc6
3. Bc4 Nf6

Include:

- 4.d3 positional approach.
- 4.Ng5 aggressive approach.
- Principal defensive responses.
- Common tactical mistakes.
- Important differences between positional and tactical continuations.

### Module 5: Fried Liver Attack

Teach the tactical line involving:

1. e4 e5
2. Nf3 Nc6
3. Bc4 Nf6
4. Ng5 d5
5. exd5 Nxd5
6. Nxf7

Explain why this line is conditional on Black's move choices.

Include other relevant Black responses, particularly 5...Na5, so the trainer does not misleadingly assume the Fried Liver position always occurs.

### Module 6: Evans Gambit

Starting sequence:

1. e4 e5
2. Nf3 Nc6
3. Bc4 Bc5
4. b4

Include:

- Gambit Accepted.
- Gambit Declined.
- Development compensation.
- Central control.
- Attacking opportunities.
- Common defensive responses.

### Module 7: Other Italian Game Responses

Include representative training against:

- Hungarian Defense with 3...Be7.
- Blackburne Shilling Gambit with 3...Nd4.
- Less common but instructive legal responses.

Clearly distinguish established theoretical lines from unusual practical responses.

Use reputable opening references and appropriately licensed opening classification data, such as the Lichess chess-openings dataset.

Do not invent opening names, ECO classifications, theoretical claims, or move statistics.

Validate every opening sequence programmatically using chess.js.

Use Stockfish to help verify tactical claims, but do not treat engine evaluation alone as authoritative opening theory.

Each initial variation should include multiple meaningful branches, strategic explanations, and realistic training endpoints.

## 9. Opening Library

Create an Opening Library page.

The Italian Game should be the only fully implemented opening at launch.

Display:

- Opening name.
- Starting position preview.
- Opening description.
- Side to play.
- Difficulty.
- Number of available variations.
- Completion percentage.
- Mastery percentage.
- Learn button.
- Practice button.
- Continue training button.

Within the Italian Game, display an organized variation tree.

Allow users to expand and collapse branches, select specific variations, and start training directly from a selected position.

Future openings may be represented in the architecture, but do not present nonfunctional opening modules as completed features.

## 10. Learn Mode

Create a guided opening-learning experience.

In Learn Mode:

- Display the current position.
- Show recommended moves using arrows.
- Explain the strategic purpose of the move.
- Explain important tactical consequences.
- Allow the player to execute the move manually.
- Optionally allow the system to demonstrate it.
- Automatically play the appropriate opponent response.
- Display alternative repertoire moves where relevant.
- Allow moving forward and backward through the lesson.
- Allow restarting the variation.

Separate explanations into:

- What to play.
- Why it works.
- What the opponent threatens.
- What the next plan is.
- Common mistakes.

The system must teach opening ideas instead of encouraging blind memorization.

## 11. Practice Mode

Practice Mode is the primary training experience.

Allow the user to practice without seeing the correct moves in advance.

Support three training types.

### Guided Practice

- Provide hints on request.
- Allow retries after incorrect moves.
- Explain errors.
- Reveal the correct repertoire move when requested.

### Repertoire Drill

- Hide arrows and recommended moves.
- Select opponent responses from the opening repertoire.
- Randomize branches.
- Track first-attempt correctness.
- Record mistakes and hint usage.
- Prevent accidental memorization of a single forced move sequence.

### Mixed Variation Challenge

- Randomly combine previously learned Italian Game variations.
- Require the player to recognize the position and select the appropriate move.
- Prioritize weak or insufficiently practiced branches.
- Increase training difficulty according to actual performance.

### Move Classification

Separate repertoire correctness from engine evaluation.

Classify moves into:

- Correct repertoire move.
- Accepted alternative repertoire move.
- Playable but outside the selected repertoire.
- Inaccuracy.
- Mistake.
- Blunder.
- Illegal move.

A legal and objectively playable move must not automatically be classified as a chess mistake simply because it is outside the selected repertoire.

Use a configurable centipawn-loss heuristic for engine-based classifications.

Normalize evaluations to the player's perspective.

Compare moves using consistent search settings, and identify mate-score transitions separately.

Engine classifications should be presented as approximate analytical feedback, not absolute judgments.

For an out-of-repertoire move, allow the user to:

- Retry the position.
- Analyze the alternative.
- Continue if the move leads to a supported repertoire position.

Do not continue generating random moves beyond the training endpoint.

## 12. Opponent Move Selection

Implement multiple opponent selection strategies.

### Repertoire Mode

Choose moves exclusively from valid branches in the selected opening repertoire.

### Random Variation Mode

Randomly select between supported branches.

### Weakness-Based Mode

Prioritize variations and positions the user has previously answered incorrectly.

### Weighted Repertoire Mode

Use explicitly configured training weights to determine branch selection.

Do not invent real-world popularity percentages.

### Engine-Assisted Mode

Allow Stockfish to help evaluate opponent candidates while remaining within the supported opening repertoire.

The default practice behavior must be repertoire-driven, not unrestricted Stockfish gameplay.

## 13. Hint System

Create a progressive hint system.

Level 1:
Provide a strategic clue without revealing the move.

Level 2:
Identify the relevant piece or tactical idea.

Level 3:
Highlight the piece and destination square.

Level 4:
Reveal the correct move and its explanation.

Record hint usage separately from correct first-attempt answers.

Do not count a revealed move as independently mastered.

## 14. Analysis Mode

Build a dedicated analysis workspace inspired by professional chess analysis interfaces.

Include:

- Interactive chessboard.
- Move history.
- Evaluation bar.
- Numerical engine evaluation.
- Multiple candidate moves.
- Principal variations.
- Engine depth.
- Engine status.
- Opening identification.
- Previous and next move navigation.
- Best-move arrows.
- Alternative variation exploration.

Allow users to analyze any position reached during training.

Support custom FEN and PGN input.

Validate imported positions and handle invalid data gracefully.

Analysis Mode must not modify recorded training performance.

## 15. Progress Tracking

Persist training progress locally.

Track:

- Total training sessions.
- Total positions attempted.
- Correct first-attempt responses.
- Incorrect responses.
- Hint usage.
- Accuracy percentage.
- Variation completion.
- Position mastery.
- Opening mastery.
- Training time.
- Frequently repeated mistakes.
- Last practice date.
- Current and longest training streaks.

Distinguish between:

- Accuracy.
- Completion.
- Mastery.

Do not calculate mastery from lesson completion alone.

Base mastery on repeated successful recall, hint-free performance, consistency, and review history.

Provide a simple spaced-repetition system.

Prioritize positions that are:

- Frequently answered incorrectly.
- Recently forgotten.
- Insufficiently practiced.
- Due for scheduled review.

Create a progress dashboard with useful charts and variation-level breakdowns.

Provide local progress export and import, along with a confirmed reset-progress action.

## 16. Training Session Completion

Opening training sessions must have explicit endpoints.

The application should not automatically transition into a full chess game.

A session can end when:

- The selected variation reaches its defined endpoint.
- The configured training depth is reached.
- The selected training positions are completed.

Use position-specific training endpoints rather than forcing every opening variation to have an identical number of moves.

Display a session summary containing:

- Opening and variation.
- Accuracy.
- Correct and incorrect moves.
- Hint usage.
- Time spent.
- Important mistakes.
- Positions requiring review.
- Mastery changes.

Provide actions for:

- Retry session.
- Review mistakes.
- Practice another variation.
- Analyze final position.
- Return to opening library.

## 17. Settings

Create a functional settings page.

### Board Settings

- Board theme.
- Piece theme.
- Board orientation.
- Coordinates visibility.
- Legal-move indicators.
- Last-move highlighting.
- Animation speed.
- Sound effects.
- Evaluation bar visibility.

### Engine Settings

- Thread count.
- Hash memory.
- Analysis depth.
- Search time.
- MultiPV.
- Automatic evaluation.
- Deep analysis toggle.

### Training Settings

- Training difficulty.
- Opponent selection strategy.
- Hint availability.
- Automatic opponent move delay.
- Session length.
- Variation randomization.
- Accepted alternative move behavior.
- Automatic mistake review.

Persist all settings locally.

## 18. Architecture and Code Quality

Use a modular, maintainable architecture.

Suggested project structure:

```
src/
app/
components/
board/
layout/
training/
analysis/
openings/
progress/
settings/
ui/
features/
learn/
practice/
analysis/
progress/
engine/
engine.service.ts
engine.worker.ts
uci.parser.ts
engine.types.ts
chess/
chess.service.ts
position.utils.ts
notation.utils.ts
openings/
repertoire.service.ts
repertoire.types.ts
opening.matcher.ts
data/
italian-game/
training/
training.service.ts
move.validator.ts
opponent.strategy.ts
mastery.service.ts
repetition.service.ts
stores/
hooks/
storage/
types/
utils/
styles/
tests/
public/
engine/
pieces/
sounds/
```

This structure is a guideline. Adjust it when a better technical organization is justified.

Follow these principles:

- Separation of concerns.
- Single responsibility.
- Strong TypeScript typing.
- Reusable components.
- Immutable state updates where appropriate.
- Predictable state management.
- Dependency isolation.
- Clear error handling.
- Proper cleanup of workers and subscriptions.
- Minimal unnecessary dependencies.
- Accessible keyboard interactions.
- Responsive layout.
- No duplicated business logic.

Use an explicit training state machine or equivalent predictable state model to prevent conflicting asynchronous actions.

Avoid unnecessary abstraction and premature enterprise-level complexity.

## 19. Performance Requirements

The application must remain responsive while Stockfish is running.

Implement:

- Lazy engine initialization.
- Engine execution outside the main UI thread.
- Cached evaluations where appropriate.
- Debounced analysis requests.
- Search cancellation.
- Lazy loading of opening modules.
- Efficient React rendering.
- Proper worker lifecycle management.
- Resource-aware engine configuration.
- Protection against duplicate opponent moves and stale asynchronous responses.

Show meaningful loading indicators, including engine download or initialization progress when available.

Do not download the full engine again on every page transition.

The application should be usable on ordinary desktop and laptop hardware, including devices with approximately 8 GB of RAM.

## 20. Testing and Validation

Write meaningful tests for:

- Legal and illegal moves.
- Castling.
- En passant.
- Pawn promotion.
- FEN and PGN handling.
- Opening sequence validation.
- Opening recognition.
- Variation branching.
- Transposition handling.
- Accepted repertoire alternatives.
- Opponent move selection.
- Training session completion.
- Training progress persistence.
- Hint tracking.
- Mastery calculation.
- Engine UCI message parsing.
- Mate-score handling.
- Engine cancellation.
- Stale engine responses.
- Worker initialization and failure handling.

Use end-to-end tests to verify complete user flows:

1. Open the application.
2. Select the Italian Game.
3. Start a lesson.
4. Play through a variation.
5. Complete a practice session.
6. Make an incorrect move and receive feedback.
7. Request a hint.
8. Analyze a position.
9. Reload the page and verify saved progress.
10. Change engine and board settings.

Run the production build, type checking, linting, unit tests, and essential end-to-end tests.

Fix actual errors rather than suppressing them.

Do not claim a test has passed unless it has actually been executed successfully.

## 21. Implementation Workflow

Before writing code:

1. Inspect the current project directory.
2. Determine whether an existing application is present.
3. Verify the available Node.js and package manager versions.
4. Verify dependency compatibility.
5. Verify the full-strength Stockfish distribution.
6. Create an implementation plan.
7. Document important architectural decisions in PROJECT_PLAN.md.

Then implement the application in the following order:

- Phase 1 — Project foundation and design system.
- Phase 2 — Application layout and functional chessboard.
- Phase 3 — Full-strength Stockfish integration.
- Phase 4 — Italian Game opening repertoire.
- Phase 5 — Learn and Practice modes.
- Phase 6 — Analysis Mode.
- Phase 7 — Progress tracking and spaced repetition.
- Phase 8 — Settings and persistent storage.
- Phase 9 — Testing, performance optimization, and visual refinement.

Maintain an IMPLEMENTATION_STATUS.md file containing:

- Completed features.
- Current implementation status.
- Remaining features.
- Known issues.
- Technical decisions.
- Test results.

After each phase, verify that the implemented functionality works before proceeding.

Do not stop after scaffolding the project or generating a visual interface.

Continue implementing the actual functionality until the MVP acceptance criteria are satisfied or a genuine technical blocker is encountered.

Do not overwrite unrelated existing files.

Do not ask unnecessary questions about minor implementation decisions. Make reasonable engineering decisions and document them.

If a critical dependency or engine build is unavailable, explain the actual blocker and implement the remaining independent functionality.

## 22. Definition of Done

The MVP is complete only when:

- The application starts successfully.
- The interface has a polished Chess.com-inspired dark visual design.
- The chessboard is fully interactive.
- All standard chess movement rules work correctly.
- The verified full-strength Stockfish engine runs successfully.
- No Stockfish Lite version is used.
- The Italian Game contains validated and usable training variations.
- Learn Mode works.
- Practice Mode works.
- Opponent moves follow the repertoire system.
- Alternative moves are handled intelligently.
- Hints and move feedback work.
- Analysis Mode returns genuine Stockfish evaluations.
- Training sessions terminate correctly.
- Progress persists across reloads.
- Settings work and persist.
- Essential tests pass.
- The production build succeeds.

Do not use fake engine evaluations, simulated progress, placeholder buttons, fabricated opening data, or nonfunctional interface controls.

## 23. Final Deliverables

Provide:

- Complete application source code.
- Installed and configured project dependencies.
- Functional Italian Game opening repertoire.
- Working full-strength Stockfish integration.
- Local development configuration.
- Automated tests.
- PROJECT_PLAN.md.
- IMPLEMENTATION_STATUS.md.
- README.md.
- Third-party asset and engine license documentation.

The README must explain:

- Installation.
- Local development.
- Production build.
- Engine configuration.
- Browser requirements.
- Cross-origin isolation requirements.
- Project architecture.
- How to add a new chess opening.
- How to modify an existing repertoire.
- How to troubleshoot engine initialization.

At the end, provide a concise implementation report identifying completed features, actual test results, remaining limitations, and the exact command required to launch the application.

Begin by inspecting the environment and verifying the technical dependencies, then proceed with the actual implementation.
