/** Curated public release copy; the version guard requires a refresh on every release. */
export const releaseHighlights = {
  version: '1.8.10',
  title: 'Works over plain HTTP',
  summary:
    'Loom in chat and VibeUI work when WebUI is opened from a LAN or Tailscale address. /sdd picks the task you named and undoes the latest completion, and the Desktop Loom graph follows your theme.',
  socialDescription:
    'WrongStack 1.8.10 fixes Loom chat and VibeUI over plain HTTP, makes /sdd pick the task you named, and themes the Desktop Loom graph.',
  cards: [
    {
      title: 'Plain-HTTP fixes',
      body: 'Loom in chat and VibeUI ACP model and effort controls no longer break when WebUI is opened without HTTPS.',
      href: '/changelog',
      linkLabel: 'Read 1.8.10 notes',
    },
    {
      title: 'Precise /sdd commands',
      body: 'Task commands prefer an exact title, and /sdd undo reverts the most recent completion.',
      href: '/changelog',
      linkLabel: 'See what changed',
    },
    {
      title: 'Themed Loom graph',
      body: 'Nodes, edges, handles and canvas controls in the Desktop Loom editor follow the active light or dark palette.',
      href: '/changelog',
      linkLabel: 'Explore the release',
    },
  ],
} as const;
