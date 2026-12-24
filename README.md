# GPT-6.3: Astra Exploration

**[Play free on itch.io](https://jpdege.itch.io/6-3-astra-exploration)** · **[Download the offline game](https://github.com/jpdiguisppe/6.3-Astra-Exploration/releases/download/v6.3.1/6.3-Astra-Exploration.html)** · **[Read the experiment](EXPERIMENT.md)**

[![Play Astra Exploration on itch.io. A ship approaches Rings.](docs/itch/launch.jpg)](https://jpdege.itch.io/6-3-astra-exploration)

> so if i just kept saying yes, would you ever decide on your own that the game was finished? or would you just keep finding things to add forever?

I asked Codex to build something interesting. It made a musical solar system. Once I could hear the planets, I wanted to fly to them.

Twice I gave Codex creative control and let it decide when to stop. In the [first release](https://github.com/jpdiguisppe/6.3-Astra-Exploration/releases/tag/v6.3.0), my route between landmarks became a melody. The second time, I asked it to make the best game it could. In the [Flight Series](https://github.com/jpdiguisppe/6.3-Astra-Exploration/releases/tag/v6.3.1), I can fly the same course twice, miss different gates and hear the difference.

Codex stopped both times. By then, I'd told it [what I was testing](EXPERIMENT.md).

## Play

[Open Astra on itch.io](https://jpdege.itch.io/6-3-astra-exploration) and select **Run game**. You can play in your browser without an account.

- **Begin flight** starts a series of six scored courses through musical gates.
- **Free exploration** lets you land anywhere from orbit, walk or glide around six worlds and find 24 landmarks.
- **Flight log** plays back your discoveries and best flights.

To play offline, open the downloaded **6.3-Astra-Exploration.html** in a modern browser. If you downloaded the source instead, extract it and open **index.html**. The game generates its own art and sound and needs no build step. The itch.io and offline copies save progress separately.

## Flight series

![Flying through the Sunfall gates above the dunes of Rings](docs/sunfall.jpg)

Use the arrows on the title screen to pick a course. Start with **Sunfall** on Rings. The ship flies forward automatically. Steer with **WASD**, the arrow keys or a drag. The small circle shows where you'll cross the next gate. Line it up with the diamond for double points.

- Hold **Space** to slow time while keeping full steering speed. Passing through gates refills your focus.
- Hold **Shift** to boost. A faster pass earns more points. Consecutive hits build a multiplier.
- Hit **14** of 24 gates for bronze, **20** for silver and **24** for gold.
- Press **R** to retry or **Esc** to pause. Choose **Explore this planet** to leave the course and glide from your current position.

Each world has its own score. Earn a medal on all six to unlock **Play finale** in the flight log. It plays your best flight on each world in sequence. A missed gate leaves a rest, and a perfect pass adds a higher note. The game keeps your highest medal on each course, using points to break ties.

## Free exploration

Try **Rings** first for the view across the dunes. Press **Play** to hear the planets. Each plays a note in E minor pentatonic as it crosses the light beam. In full system view, drag a planet along its path to change the rhythm. The mixer changes tempo or generates a new arrangement.

## Fly straight to the surface

Pick a planet with **1–6** or click it. Drag to rotate your view around it and line up the area you want under the centre sight. Hold **W** to fly all the way down. You can also approach a planet directly from free flight.

When the altitude readout appears, release **W** to hover. Drag to steer, use **A / D** to move sideways, **Q / E** to descend or climb, and **S** to reverse back into space. Keep flying toward the ground to land automatically. The camera levels out for the last few metres. If a rock or tree blocks your spot, you'll land beside it.

Scrolling or spreading two fingers to zoom in from orbit also starts a descent. Drag to steer on the way down. The on-screen stick lets you take control of your speed and direction. **Land** and **L** remain shortcuts to the original landing site.

## Explore a planet

![The lights of Verdant Crown on Jade](docs/jade.jpg)

Press **X** to scan. You'll face the nearest undiscovered landmark and see a temporary trail over the terrain. Use **F** for mouse look where your browser supports it. Press **Esc** to release the pointer.

Press **P** to open a map of the terrain. The white arrow shows your location and heading. The landing site marks your actual touchdown point. Pick a numbered landmark, choose the landing site or tap anywhere to set a custom pin. You'll turn to face your destination. Follow the diamond with **W** or the touch stick. The distances show the shortest route over the globe.

Press **G** to glide, then hold **Shift** while moving to boost. Press **G** again to touch down. Approaching within 10 metres on foot records a landmark. When you reach the marked landmark, the compass picks the nearest undiscovered one on that planet. Custom pins stay in place. Press **H** on the surface to face the landing site.

While gliding, press **Q** to descend or **E** to climb. Keep holding **E** or tap **Ascend** to fly back into space. The **L** shortcut still takes you directly to orbit.

These miniature worlds have different sizes and gravity. The table gives the distance around each globe at its reference radius. A boosted glide around Jade takes about 22 seconds.

| Planet | Quick landing site | Circumference | Note | Orbit length |
| ------ | ------------------ | ------------- | ---- | ------------ |
| Jade   | Verdant highlands  | 1.63 km       | E5   | 2 beats      |
| Frost  | Ice fields         | 1.92 km       | B4   | 3 beats      |
| Ember  | Basalt valley      | 2.17 km       | G4   | 4 beats      |
| Iris   | Violet basin       | 2.39 km       | D4   | 6 beats      |
| Rings  | Amber dunes        | 3.02 km       | A3   | 8 beats      |
| Tide   | Tidal flats        | 2.64 km       | E2   | 12 beats     |

## Hear your journey

Press **J** after the first discovery and choose **Play melody**. Each coloured point represents a landmark. Watch the score to see which place you're hearing. The orbital music pauses while your melody plays.

Finding the last landmark opens **Journey complete**. Play the full piece to hear the closing chord, or close the log and keep exploring. Press **J** to listen again whenever you like.

Your best flights, discoveries, tempo and arrangement stay in local browser storage when available. The original six discoveries count toward the 24 landmarks.

## Controls

These controls apply to free exploration. Press **Esc** or select the Astra emblem to return to the title screen.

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
| Open or close the flight log                                               | J                                                    |
| Show controls                                                              | ?                                                    |

On a touchscreen, drag the landscape to look around. Use the left stick to move and push it all the way to run or boost. Tap **Map** or **Glide** for longer journeys. The game uses WebGL 2 for the detailed scenery and includes a simpler software renderer.

## Development

The courses use the same spherical terrain as free exploration. The game samples the terrain along each route to set the altitude of the gates and camera. The flight score follows distance along the course so the percussion and harmonies respond to changes in speed.

The browser loads plain scripts in the order listed in index.html. The flight renderer, surface renderer and music engine share the same simulation clock. The orbit renderer and the approach camera use the same rotating planet frame. The game tests the full flight path between frames for planet intersections, converts the camera to planet-centred metres, then blends from the orbital texture to the detailed terrain. Steering stays active throughout.

The terrain uses a cube projected onto a sphere with shared edges. Walking, the relief map and both renderers use the same terrain mesh. The camera follows the local vertical and carries its heading across the poles.

With Node.js 20 or later, run the tests or build a portable single-file copy.

```sh
node --test
node tools/pack.cjs
```

The tests cover orbital aiming, moving targets, boosted entries, reversing, automatic touchdown, closed terrain, repeatable scenery, obstacle collisions, complete circuits on foot and in glide mode, pole crossings, routes to all 24 landmarks, the discovery order, melody playback, all six flight courses, scoring, focus, ascent and the finale. The portable copy appears in `dist/6.3-Astra-Exploration.html`.

I used that same file for the [itch.io release](docs/itch/README.md). The page artwork, description and packaging instructions are there too.
