# Seesaw prototype

A seesaw balance task as a TypeScript web app. Participants add labelled boxes to the
left arm (_negative experiences_) or the right arm (_positive supports_) of a seesaw.
Each box's size is its weight. The beam tips according to the lever rule, and a dial
shows the resulting outcome.

## Quick start

```bash
pnpm install
pnpm dev          # http://localhost:5173
pnpm check        # typecheck + lint + format check + tests
pnpm build        # production build in dist/
```

Requires Node ≥ 22 and pnpm.

## What works

- **Boxes:** create, update (label, side, size) and remove them with the toolbar.
- **Physics:** boxes fall, land, stack, and fall again when the box under them is removed.
- **Dragging:** drag a box along its arm. On a keyboard, `←`/`→` (with `Shift` for bigger
  steps) move the selected box, `Delete` removes it and `Esc` deselects it.
- **Tilt:** the beam tips in proportion to the imbalance, with a damped wobble when a box
  lands. The dial follows the beam.
- **Phases:** multi-phase flow and a completed state.
- **Recording:** every action goes into a timestamped event log. The log is saved after
  each event and the session resumes after a reload.
- **Export:** the _Data_ button (bottom right) shows live model values and exports the
  session as JSON.
- **Accessibility:** a hidden box list for keyboard and screen-reader users, a live text
  summary of the balance, and visible focus.
- **Responsive:** resizes to any window, renders crisply on HiDPI screens, and supports
  touch and pointer input.

## Stack

| Concern    | Choice                                                  | Why                                                                                   |
| ---------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Physics    | Rapier 2D, `@dimforge/rapier2d-deterministic-compat`    | Results are identical across platforms, state can be snapshotted, actively maintained |
| Rendering  | PixiJS v8                                               | Fast WebGL 2D renderer; only draws, no game framework attached                        |
| UI         | React 19                                                | Dialogs and buttons are real DOM: accessible and easy to localise                     |
| Validation | Zod 4                                                   | One schema serves as both the type and the runtime check for configs and stored data  |
| Tooling    | Vite 8, TypeScript 6 (strict), ESLint, Prettier, Vitest | TypeScript 7 is not yet supported by typescript-eslint, so it is pinned to 6.0        |

## Architecture

```
src/
  shared/    Framework-free helpers: math (vectors, poses, ranges), outward search,
             tiny observable store, DOM helpers.
  domain/    Pure TS research logic: types, constants, errors, geometry, balance model,
             event schema, reducer (session.ts), draft validation. No rendering or physics.
  config/    Study configuration (labels, sizes, beam, phases) plus its Zod schema.
  session/   SessionStore (commands → events, persistence), ports, export builder.
  engine/    Fixed-timestep loop, beam spring (BeamMotion).
  physics/   SeesawPhysics port (types.ts), constants, pure stacking geometry,
             Rapier adapter.
  render/    Pixi scene: SeesawRenderer, views, scene/box metrics (constants.ts),
             frame types. Receives a frame, draws it.
  game/      SeesawGame (composition root and loop) plus its collaborators:
             PhysicsSync (session → physics), FrameComposer (poses per frame),
             rules.ts (tilt, impact kick, settle), DragController, constants, types.
  ui/        React components, hooks and all participant-facing copy (copy.ts).
  app/       App shell, service wiring, user commands (commands.ts).
```

Every layer keeps its tunables in a `constants.ts` and its contracts in a `types.ts`.
ESLint enforces the readability rules: braces on every branch, no nested ternaries, at most
4 parameters, nesting depth 3 and cyclomatic complexity 10 per function.

Data flows one way:

```
UI / pointer ──commands──▶ SessionStore ──events──▶ log (persisted, exported)
                               │ snapshot
                               ▼
                         PhysicsSync ──────────▶ physics (falling, landing, stacking)
                               │                      │ landings
                               ▼                      ▼
                         BeamMotion (target from balance model) ──▶ renderer
```

### Performance

- The loop sleeps when nothing moves; an idle page does no simulation, layout or drawing.
- Per-frame code allocates nothing for resting boxes: poses live in reused buffers, the
  physics adapter caches its resting list and keeps a falling-box counter.
- Session events that do not change the boxes (visibility, resume) skip reconciliation.
- Text fitting and geometry are rebuilt only on label, size or viewport changes.
- Rapier (1.3 MB gzip) loads in parallel with Pixi in its own chunk.

### Key decisions

1. **The beam angle comes from the balance model, not from free rigid-body physics.** A
   real seesaw only has two resting states, fully left or fully right, which would make
   the dial binary. With `τ = Σ weight · distance` per side, the model computes
   `outcome = tanh((τ₊ − τ₋) / torqueScale)` in [−1, 1]. A damped spring then drives the
   beam to `−outcome · maxTilt`. Only boxes that have actually
   landed count towards the beam, so it tips on touchdown.
2. **Landed boxes are welded to the beam** at the position the domain dictates. They
   cannot slide or topple, so the screen always matches the recorded state.
3. **Overhangs settle.** A box that lands with its centre of mass past the edge of the box
   below is moved to the nearest stable spot. The move is logged as
   `box_moved` with `cause: "settle"`, separate from participant moves.
4. **The session is event-sourced.** The append-only log is the research record, and all
   state is derived from it by replay (`domain/session.ts`). Timestamps use a monotonic
   clock (`performance.now`), with wall-clock time stored alongside.
5. **Physics runs at a fixed 60 Hz step with interpolated rendering**, so 60, 120 and
   144 Hz screens behave the same. The loop sleeps when nothing moves.
6. **Boundaries are ports.** `SeesawPhysics` (swap in Planck.js), `SessionRepository`
   (swap in IndexedDB or a backend) and `StudyConfig` (load per study) can each be
   replaced without touching the rest.

### Event log (export format)

```jsonc
{
  "seq": 7,
  "t": 12840,
  "at": "2026-12-18T15:02:11.204Z",
  "phase": 0,
  "type": "box_moved",
  "id": "…",
  "from": 2.15,
  "distance": 0.85,
  "cause": "participant",
}
```

The event types are `session_started`, `session_resumed`, `box_created`, `box_updated`,
`box_moved`, `box_removed`, `phase_finished` and `visibility_changed`. The export adds, for
each event, the balance after it (`after.totals`, `after.netTorque`, `after.outcome`) and
the final state.

## Configuration

`src/config/studyConfig.ts` holds the default study:

- side labels;
- box sizes, each with a weight and an edge length;
- beam length, thickness, fulcrum offset and maximum tilt;
- `torqueScale`, the sensitivity of the balance model;
- phases and the label length limit.

The fulcrum can be moved off-centre (`fulcrumOffset`), which lengthens one arm and gives
that side more leverage.

## Testing

`pnpm test` runs 56 unit tests in Node, with no browser:

- **Shared:** outward search, pose math, store patching.
- **Domain:** balance model, placement, validation.
- **Session:** event log, timing, persistence and resume, export.
- **Physics with real Rapier:** landing and welding, stacking and cascading falls, a
  bit-identical determinism check, stability rules.
- **Engine:** fixed-step loop catch-up and sleeping, beam spring.
- **Game:** tilt and impact rules, settle on overhang, physics sync (new / moved /
  re-weighted / dragged boxes), frame composition, app commands.

## Known limitations / next steps

- The balance formula, constants and phase content are placeholder defaults. They live in
  config and `domain/balance.ts`.
- Persistence is `localStorage`. A backend or a survey-platform integration would plug in
  as a `SessionRepository`.
- No i18n yet. All copy is in the config and `ui/copy.ts`, ready for extraction.
- Cross-browser determinism is guaranteed by the Rapier build but not yet checked in CI.
  Next step: a Playwright golden test on Chromium, Firefox and WebKit.
- The researcher _Data_ panel and _New session_ are for demos and should be hidden from
  participants.
