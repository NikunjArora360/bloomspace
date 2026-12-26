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

Chosen by the founder. Blue is the highlight. Black and white are only for small controls. The values live in [`src/theme.css`](../src/theme.css), and the sky that paints them is [`src/app/sky.ts`](../src/app/sky.ts). Change both together.

## The two skies

Read each row from the top of the screen to the bottom.

| | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| **Night** | `#000000` | `#050f38` | `#1238c8` | `#407cf8` | `#edf3ff` |
| **Day** | `#ffffff` | `#e4eefd` | `#b6d4fc` | `#78b0fa` | `#5292f3` |

Highlight blue: `#2450e6`. Text on glass: `#0a1230`.

## How the fade works
- **One shape for both.** A wide valley: the light sits low behind the prompt and climbs at both sides, slightly higher on the right.
- **Black, or white, holds the top half.** The colour gathers at the bottom, and never sits in a band across the middle.
- **Night ends in a bright icy edge.** That edge is what makes it look shiny.
- **Never purple.** The left is a deeper blue and the right a clearer one.
- **Very fine noise** hides the steps that dark gradients show on most screens.

## Switching between them
The light rises from the horizon and passes through blue. Fading straight from black to white would go grey. Everything on the page changes together over 1.1 seconds. People who ask their computer for less motion get a quick change instead.

## The prompt box
- 660 wide, 166 tall, corners of 30. It grows with the text, up to about a third of the screen.
- Frosted ice blue at night, frosted white by day, with a thin light rim and a soft shadow.
- Four flowers choose the model: Iris, Rose, Lotus, Moonflower. The chosen one is blue.
- The start button is black into navy, and lights up blue when there is something to send.
- Typed text is Manrope.

## The first page
Only the sky, the prompt box and the small light switch at the top left. No words. Names appear for screen readers and on hover, and a message appears only when something is wrong.
