# 02:17

An interactive 3D sandbox website. You are a cat on a tiny spherical planet that holds one Delhi mohalla. It is always night, always 02:17. It is Yatharth Jorwal's personal site: his details are scattered through the world as things to find.

## Read these, in this order

- `docs/RULES.md` — the owner's hard rules. Read before any change; they outrank everything else here.
- `docs/STATUS.md` — what exists, what is in flight, what is next. Read at the start of a session; update it when a step lands.
- `docs/BRIEF.md` — creative direction: world, look, flow, tone. Read before designing, modelling or writing anything a visitor sees.
- `docs/CONTRACT.md` — technical contract: scale, GLB naming, module APIs, who owns which file. Read before writing code or a Blender script.
- `docs/DECISIONS.md` — why things are the way they are. Read before reopening a choice; append a line when a choice is made.
- `docs/research/*.md` — how the reference sites work, the Blender pipeline, the physics proof, the owner's site content. Read the one that matches the task.

## Working agreements

- **Checkpoint as you go.** Work can be cut off at any moment by a usage limit, and only what is on disk survives. Every task has a brief and log at `docs/progress/<task>.md`: read it first, and rewrite its Done, Next and Gotchas after each milestone. The lead keeps `docs/STATUS.md` current the same way. Write deliverables in pieces as they are confirmed.
- **Spend carefully.** The owner's usage is tight: few agents at a time, cheaper models for reading and mechanical work.

- Models are born in Blender scripts: `tools/blender/build_*.py` writes `public/models/*.glb`. Change the script and rebuild; the `.glb` is output.
- See it before calling it done: view the preview render of a model, play the page for code.
- A choice the owner makes goes in `docs/DECISIONS.md` the same turn. Mark who made it: the owner, or Claude.
- `docs/refs/` holds the owner's reference images and personal photos. It stays out of git.
- The reference sites teach technique. Code, models, textures, fonts, sounds, names and layouts here are our own.
