# Web version

The repository root is a Next.js app with two pages:

- `/` presents the project next to a 3D twin of the installation.
- `/console` is the control panel. Its commands move the same 3D flowers.

Both run in the browser and need no hardware. `lib/garden/` holds a port of the
Emotion Reactor (`python_host/vision/emotion_reactor.py`) and virtual nodes that accept
the same OSC addresses as the ESP32 sketches. Camera input is optional and is analysed
locally with MediaPipe.

```sh
pnpm install
pnpm dev        # http://localhost:3000
pnpm typecheck
pnpm build
```

To drive real nodes, start `python_host/ui/app.py`, then run the console against it:

```sh
NEXT_PUBLIC_API_MODE=live FLASK_BACKEND_URL=http://localhost:5000 pnpm dev
```

The lotus opens at rest and closes when alert, as described on the exhibition label. The
archived sketch uses different angles for those two states.
