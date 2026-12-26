import { exportSite } from './render'
import { AXIS_NAMES, rating, type Project } from './project'

/** Everything about a project as plain files. Built from the project each time, so they never go stale. */
export function projectFiles(p: Project): Record<string, string> {
  const f: Record<string, string> = {}
  const li = (a: string[]) => a.map((x) => `- ${x}`).join('\n') || '- Nothing yet'
  f['README.md'] = `# ${p.name}\n\n${p.promise || p.prompt}\n\nMade with Bloomspace.\n\nOpen \`site/index.html\` in a browser. There is nothing to install.\n\n**Forms:** these files have no server, so answers stay in the visitor's own browser. Connect a database before real people use them.\n`
  if (p.report) f['docs/idea.md'] = `# The idea\n\n> ${p.prompt.replace(/\n/g, ' ')}\n\n**${rating(p.report)}/100.** ${p.report.verdict}\n\n${p.report.basis === 'reasoning' ? '_This is an argument, not market research. Nothing here was looked up._\n\n' : ''}## Good\n${li(p.report.good)}\n\n## Flaws\n${li(p.report.flaws)}\n\n## Scores\n${p.report.axes.map((a) => `- ${AXIS_NAMES[a.key]}: ${a.score}/20. ${a.why}`).join('\n')}\n\n## Chosen\n${p.choice === 'better' ? `The stronger version: ${p.report.better?.idea}` : p.choice === 'mine' ? 'The original idea.' : 'Not decided yet.'}\n`
  if (p.plan) f['docs/plan.md'] = `# The plan\n\n${p.plan.summary}\n\n${p.plan.steps.map((s) => `- [${s.on ? 'x' : ' '}] **${s.title}:** ${s.detail}`).join('\n')}\n\n## Not building\n${li(p.plan.wont)}\n`
  if (p.roadmap.cards.length) f['docs/roadmap.md'] = `# Roadmap\n\n${p.roadmap.cards.map((c) => `- [${c.checked ? 'x' : ' '}] ${c.date ? `${c.date} ` : ''}**${c.title}** ${c.why}`).join('\n')}\n`
  if (p.phase === 'studio') for (const [k, v] of Object.entries(exportSite(p.site, p.assets))) f[`site/${k}`] = v
  return f
}
export const safeName = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'site'
