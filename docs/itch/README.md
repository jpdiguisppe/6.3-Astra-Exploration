# Astra on itch.io

**[Play in your browser](https://jpdege.itch.io/6-3-astra-exploration)** · [View the page at launch](public-page.jpg) · [Read the experiment](../../EXPERIMENT.md)

I published [Flight Series v6.3.1](https://github.com/jpdiguisppe/6.3-Astra-Exploration/releases/tag/v6.3.1) as a free browser game. I wanted players to be able to try both ways of making music and read about the two times I asked Codex to decide when to stop.

## Rebuild the upload

The ZIP I uploaded contains one file. Its `index.html` matches the [offline download](https://github.com/jpdiguisppe/6.3-Astra-Exploration/releases/download/v6.3.1/6.3-Astra-Exploration.html) byte for byte.

From the repository root, run these commands with Node.js 20 or later and Python 3.

```sh
node tools/pack.cjs
python3 - <<'PY'
from zipfile import ZIP_DEFLATED, ZipFile

with ZipFile("dist/Astra-Flight-Series-v6.3.1.zip", "w", compression=ZIP_DEFLATED) as archive:
    archive.write("dist/6.3-Astra-Exploration.html", "index.html")
PY
```

On itch.io I selected **HTML**, **This file will be played in the browser**, **Click to launch in fullscreen**, **Mobile friendly** and **No payments**.

## Page materials

The [description](description.html) includes the original prompt, both experiments and links back to GitHub. The artwork comes from the game's own renderer.

| Page element | File |
| --- | --- |
| Cover | [Astra and Rings](cover.jpg) |
| Launch screen | [640 × 360](launch-640.jpg) · [1280 × 720](launch.jpg) |
| Background | [Starfield](starfield.jpg) |
| Gallery in display order | [Cinder Rush](cinder.jpg) · [Gliding](gliding.jpg) · [Sunfall](../sunfall.jpg) · [Jade](../jade.jpg) · [Orbit](orbit.png) |

## AI disclosure

I used OpenAI Codex to design and write Astra, including the shaders, 3D models, musical arrangements and interface text. The game renders its graphics and synthesizes its sounds in your browser. I directed the experiment and used Codex to help write this page.
