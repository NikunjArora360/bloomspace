# Design rules

The goal is no AI slop: stunning, distinctive front ends.

- **Curated library:** layouts, type pairings, motion and components chosen by a person.
- **Banned habits:** purple gradients, identical card grids, emoji icons, filler text.
- **Three directions:** show three very different looks before building.
- **Design critic:** a second AI reviews screenshots and sends weak screens back.
- **Human standard:** early results are scored by hand, and those scores become the bar.
- **Inspiration, not copying:** learn from references without cloning them.

The three directions and the design critic both work in the demo.

# Our look

Chosen by the founder. Lavender is the mood and blue is the highlight. Black and white are only for small controls. The values live in [`src/theme.css`](../src/theme.css), and the sky that paints them is [`src/app/sky.ts`](../src/app/sky.ts). Change both together.

## The two skies

Read each row from the top of the screen to the bottom.

| | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| **Night** | `#000000` | `#080b30` | `#262ea8` | `#7a74d8` | `#aa9ee2` |
| **Day** | `#f5f2fe` | `#e8e3fa` | `#d0c8f2` | `#b4aae8` | `#968ede` |

Highlight blue: `#2450e6`. Text on glass: `#0a1230`.

## How the fade works
- **One shape for both.** A wide valley: the light sits low behind the prompt and climbs at both sides, slightly higher on the right.
- **Black, or white, holds the top half.** The colour gathers at the bottom, and never sits in a band across the middle.
- **Both skies end in a soothing lavender.** No white edge at night, and no pure white by day.
- **Deep blue carries the night into lavender.** There is no light blue in either sky.
- **Very fine noise** hides the steps that dark gradients show on most screens.

## Switching between them
The light rises from the horizon and passes through lavender blue. Fading straight from black to white would go grey. Everything on the page changes together over 1.1 seconds. People who ask their computer for less motion get a quick change instead.

## The prompt box
- The shape of the founder's reference: about 52% of the page wide (620 to 880), three times as wide as tall. Every part scales with the width. It grows with the text.
- Frosted ice blue at night. By day it is a darker lavender with a fine violet edge, so it stands out from the page.
- Four chips: Android, IOS, Mac OS, Windows. They choose the screen a project is first shown on, phone or laptop. A clicked chip goes dark and looks pressed in; clicking it again clears it.
- The model is picked from the idea and can be changed on the plan.
- The Generate button is one colour, `#15172b`. It goes black while pressed.
- While the box is empty, 25 example ideas take turns, one every 1.1 seconds. They stop for people who ask their computer for less motion.
- Typed text is Manrope.

## The first page
Only the sky, the prompt box and the small light switch at the top left. The only words are the ones inside the box. A message appears only when something is wrong.
