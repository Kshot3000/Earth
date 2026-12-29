# Sounds

All sounds of the Windows game are original. `unreal/Tools/sounds.mjs` computes them from scratch, so no recording and no license is involved.

A real recording can replace any of them. Put a WAV file with the same name, such as `rain.wav`, in `unreal/Sounds/` and add a line here. Only public domain (CC0) or CC BY recordings, and never anything from another game, film or video.

| File | Source | Author | License |
| --- | --- | --- | --- |
| none yet | | | |

## Listening without the game

`docs/sounds/` holds every sound as an MP3, and `docs/sounds/scenes/` holds six mixes as the game plays them, such as a walk downtown or a drive up to 60 mph. They are copies for people to judge; the game uses the WAV files. Make new ones after a change:

```sh
node unreal/Tools/sounds.mjs && node unreal/Tools/sound_scenes.mjs
```

The files are then in `build/unreal/sounds/`. The scenes copy their loudness and pitch rules from `EarthSound.cpp`, and they leave out other cars and the direction a sound comes from.
