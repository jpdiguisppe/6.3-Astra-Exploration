# 6.3 Astra Exploration

i asked codex “whats something sick you could do/build?”

a few prompts later im asking why i can only explore a 310 meter area on a planet

i didnt have a space game in mind. i just wanted to see where we'd end up if i kept going along with codex's suggestions. out of everything it could've made, why a solar system? how many more ideas would it give me if i kept saying yes?

i was making suggestions too. once i could fly around the planets i wanted to land on them. once i could land i wanted to explore the whole planet. then i was like why do i even need a land button if i can just fly straight down?

eventually i asked it

> so if i just kept saying yes, would you ever decide on your own that the game was finished? or would you just keep finding things to add forever?

it said astra was probably already done. so i gave it full creative control and told it to decide for itself.

it added one more thing lol

there are 24 landmarks across 6 planets. each one adds a note to a song in the order you find them. so if you and i take different routes we can end up with different songs.

it fixed a few bugs, released the game on github and called it finished. which left me with one more question

> so did you stop because you actually thought astra was finished or because you knew i was testing whether you'd stop?

it said both. now i wanna know what would've happened if i never told it i was testing it.

[read codex's side of it](EXPERIMENT.md) · [download the game](https://github.com/jpdiguisppe/6.3-Astra-Exploration/releases/download/v6.3.0/6.3-Astra-Exploration.html)

## how to play

download **6.3-Astra-Exploration.html** and open it in your browser. if you downloaded the whole repo, unzip it and open **index.html**. it works offline.

- pick a planet with **1–6**, drag to aim and hold **W** all the way down. you'll land automatically.
- press **P** for the map and **G** to glide. get within 10 meters of a landmark on foot to record it.
- press **J** and hit **Play melody** to hear your route so far. you can keep exploring after you find all 24.

<details>
<summary>flying, landing and exploring</summary>

Try **Rings** first for the view across the dunes. Press **Play** to hear the planets. Each plays a note in E minor pentatonic as it crosses the light beam. In full system view, drag a planet along its path to change the rhythm. The mixer changes tempo or generates a new arrangement.

### Fly straight to the surface

Pick a planet with **1–6** or click it. Drag to rotate your view around it and line up the area you want under the center sight. Hold **W** to fly all the way down. You can also approach a planet directly from free flight.

When the altitude readout appears, release **W** to hover. Drag to steer, use **A / D** to move sideways, **Q / E** to descend or climb, and **S** to reverse back into space. Keep flying toward the ground to land automatically. The camera levels out for the last few meters. If a rock or tree blocks your spot, you'll land beside it.

Scrolling or spreading two fingers to zoom in from orbit also starts a descent. Drag to steer on the way down. The on-screen stick lets you take control of your speed and direction. **Land** and **L** remain shortcuts to the original landing site.

### Explore a planet

Press **P** to open a map of the terrain. The white arrow shows your location and heading. The landing site marks your actual touchdown point. Pick a numbered landmark, choose the landing site or tap anywhere to set a custom pin. You'll turn to face your destination. Follow the diamond with **W** or the touch stick. The distances show the shortest route over the globe.

Press **G** to glide, then hold **Shift** while moving to boost. Press **G** again to touch down. Approaching within 10 meters on foot records a landmark. When you reach the marked landmark, the compass picks the nearest undiscovered one on that planet. Custom pins stay in place. Press **H** on the surface to face the landing site.

These miniature worlds have different sizes and gravity. The table gives the distance around each globe at its reference radius. A boosted glide around Jade takes about 22 seconds.

| Planet | Quick landing site | Circumference | Note | Orbit length |
| ------ | ------------------ | ------------- | ---- | ------------ |
| Jade   | Verdant highlands  | 1.63 km       | E5   | 2 beats      |
| Frost  | Ice fields         | 1.92 km       | B4   | 3 beats      |
| Ember  | Basalt valley      | 2.17 km       | G4   | 4 beats      |
| Iris   | Violet basin       | 2.39 km       | D4   | 6 beats      |
| Rings  | Amber dunes        | 3.02 km       | A3   | 8 beats      |
| Tide   | Tidal flats        | 2.64 km       | E2   | 12 beats     |

### Hear your journey

Press **J** after the first discovery and choose **Play melody**. Each colored point represents a landmark. Watch the score to see which place you're hearing. The orbital music pauses while your melody plays.

Finding the last landmark opens **Journey complete**. Play the full piece to hear the closing chord, or close the log and keep exploring. Press **J** to listen again whenever you like.

Your discoveries, tempo and arrangement stay in local browser storage when available. The original six discoveries count toward the 24 landmarks.

</details>

## controls

| Action                                                                     | Input                                                |
| -------------------------------------------------------------------------- | ---------------------------------------------------- |
| Visit a planet                                                             | Click it, use the destination controls, or press 1–6 |
| Orbit or look around                                                       | Drag                                                 |
| Zoom                                                                       | Scroll or pinch                                      |
| Fly, walk or glide                                                         | W A S D                                              |
| Descend or ascend in space                                                 | Q / E                                                |
| Boost or run                                                               | Hold Shift                                           |
| Planet map                                                                 | P                                                    |
| Glide or touch down                                                        | G                                                    |
| Face the landing site on the surface or return to the system view in space | H                                                    |
| Quick land or take off                                                     | L                                                    |
| Turn or look up and down on foot                                           | Arrow keys                                           |
| Jump                                                                       | Space                                                |
| Toggle music                                                               | M                                                    |
| Open or close the discovery log                                            | J                                                    |
| Show controls                                                              | ?                                                    |

On a touchscreen, drag the landscape to look around. Use the left stick to move and push it all the way to run or boost. Tap **Map** or **Glide** for longer journeys. The game uses WebGL 2 for the detailed scenery and includes a simpler software renderer.

<details>
<summary>how it works and how to run the tests</summary>

The browser loads plain scripts in the order listed in index.html. The flight renderer, surface renderer and music engine share the same simulation clock. The orbit renderer and the approach camera use the same rotating planet frame. The game tests the full flight path between frames for planet intersections, converts the camera to planet-centered meters, then blends from the orbital texture to the detailed terrain. Steering stays active throughout.

The terrain uses a cube projected onto a sphere with shared edges. Walking, the relief map and both renderers use the same terrain mesh. The camera follows the local vertical and carries its heading across the poles.

With Node.js 20 or later, run the tests or build a portable single-file copy.

```sh
node --test
node tools/pack.cjs
```

The tests cover orbital aiming, moving targets, boosted entries, reversing, automatic touchdown, closed terrain, repeatable scenery, obstacle collisions, complete circuits on foot and in glide mode, pole crossings, routes to all 24 landmarks, the discovery order, melody playback and the ending. The portable copy appears in `dist/6.3-Astra-Exploration.html`.

</details>
