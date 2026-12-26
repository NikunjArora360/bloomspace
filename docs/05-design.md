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

Chosen by the founder on 26 December 2026. It replaces the blue skies, which stay in the Git history. **Black only. No light mode.** The colours live in [`src/theme.css`](../src/theme.css). The hands, flower and mesh are also editable shapes in [Figma](https://www.figma.com/design/ZzCLAQyVZ3nsTHxEBr213S).

| Use | Colour |
|---|---|
| The page | `#000000` |
| The builder's right side | `#0b0b0c` |
| Cards, the message box, menus | `#141416` |
| Controls | `#1d1d20` |
| Anything switched on | `#2b2b2f` |
| Quiet text, text | `#929298`, `#ececee` |
| The one thing that matters most | `#ffffff` |

## Rules
- **No outlines.** Depth comes from small steps of grey.
- **Slightly curved corners** everywhere: 16 for big panels, 12 for cards, 9 for controls.
- **Nothing bulky.** Options wait in the drawer or a small menu until they're needed.
- **Pressed means darker.**
- **Colour only in a small dot** beside a verdict: green, amber or red.

## The story, from the first page to the builder
1. **Two hands** made of dots wait on both sides of a white prompt box. On narrow screens they meet above it.
2. **Generate.** The box melts into one drop and becomes a small light.
3. **The hands reach in** slowly, and the fingers touch the light.
4. **A ripple** leaves that point. The hands fall apart into dots, and the dots become the mesh.
5. **The mesh settles** into the builder's right side while the chat fades in. It is one scene, drawn by one file: [`src/app/field.ts`](../src/app/field.ts).

It takes about four seconds. A click or Escape skips it. People who ask their computer for less motion go straight in.

## The first page
- The box is about 52% of the page wide and three times as wide as tall.
- Two folder tabs, **Web app** and **Mobile app**. One white shape slides between them. They choose the screen a project is first shown on.
- Example ideas are typed out, taken back and typed again. Pressing Generate on an empty box uses the idea being typed.

## The builder
- **Drawer, top left:** new project, all projects, then Build, Idea, Data, Files and Roadmap, then recent projects.
- **Chat on the left, the site on the right.** Drag between them to share the room, or hide the chat.
- **The flower** is the AI's face, read from the founder's video. It blooms while the AI thinks or builds, and holds still while you type.
- **The mesh** fills the right side until there is something real to see. It follows the cursor like heavy cloth and settles without bouncing.
