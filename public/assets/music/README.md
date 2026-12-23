# Background Music & Custom Soundtracks

Only CC0 / original audio is bundled in this repository (`forget-me-not-loop.ogg`, CC0 1.0 — see [`SOURCES.md`](SOURCES.md)). No copyrighted film scores or commercial OST recordings are included or downloaded.

The game also layers an original, synthesized psychological-thriller underscore (`src/ambienceScore.js`) and distant coastal cues (foghorn, harbor buoy bell, wind, waves, thunder) so the island carries a brooding coastal-noir atmosphere out of the box.

## Adding your own legally licensed tracks

If you have audio files you are licensed to use (`.ogg`, `.mp3`, `.flac`, or `.wav`):

1. Copy the audio files into `public/assets/music/`.
2. Add them to `public/assets/music/manifest.json`:

```json
{
  "tracks": [
    {
      "id": "forget-me-not",
      "title": "Forget Me Not",
      "file": "forget-me-not-loop.ogg",
      "moods": ["clear", "mist", "indoors"],
      "gain": 1
    },
    {
      "id": "harbor-theme",
      "title": "My Licensed Harbor Theme",
      "file": "harbor-theme.ogg",
      "moods": ["mist", "storm", "night"],
      "gain": 0.9
    }
  ]
}
```

Supported `moods` tags: `"all"`, `"clear"`, `"mist"`, `"rain"`, `"storm"`, `"night"`, `"indoors"`.

> **Tip:** Avoid committing personal/commercial licensed audio files to a public repository. Keep them local or add their filenames to `.gitignore`.
