# Bloomspace

**Where ideas open.**

Bloomspace is an AI app builder that tells you the truth about your idea, then makes it beautiful. It challenges the idea first, offers a stronger version, and then builds it with you like a co-founder who cares about the business.

**Status:** working builder in demo mode. The logic is real; the AI's words and sites are scripted, because no Claude API is connected yet.

## Run it

You need [Node.js](https://nodejs.org) 22.12 or newer.

```
npm install
npm run dev
```

On Windows, double-click `Open Bloomspace.bat` instead. It does both steps for you.

Then open http://localhost:5173. Saved projects and the example prompts are at http://localhost:5173/#/projects. `npm run check` runs the type check and the tests.

What to type, and what is real: [Demo guide](docs/09-demo.md).

## The plan

| Document | What's inside |
|---|---|
| [Vision](docs/01-vision.md) | The idea, the audience, what makes us different |
| [Features](docs/02-features.md) | The five spaces, must-haves, versions 1 to 3 |
| [Models and modes](docs/03-models.md) | Iris, Rose, Lotus, Moonflower, and effort levels |
| [Voice and story](docs/04-voice-and-story.md) | How the co-founder talks, and the story moments |
| [Design rules](docs/05-design.md) | How we avoid AI slop |
| [Money](docs/06-money.md) | Pricing, credits, costs, and profit estimates |
| [Decisions](docs/07-decisions.md) | Agreed, rejected, and still open |
| [Build plan](docs/08-build-plan.md) | What we make first, and in what order |
| [Demo guide](docs/09-demo.md) | The four prompts, and what is real or scripted |

## Working rule

Read this repository before building or writing any code, every time. If a decision changes, update the documents in the same piece of work.
