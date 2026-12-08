import { element, svgElement } from '../dom.js';

function hiveArt() {
  const svg = svgElement('svg');
  svg.setAttribute('viewBox', '0 0 40 40');
  svg.setAttribute('class', 'state-art');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  for (const [d, className] of [['M20 2L35.6 11V29L20 38L4.4 29V11Z', 'logo-hex'], ['M20 12L27 16V24L20 28L13 24V16Z', 'inner']]) {
    const path = svgElement('path');
    path.setAttribute('d', d);
    path.setAttribute('class', className);
    svg.append(path);
  }
  return svg;
}

export function EmptyState() {
  const box = element('section', undefined, 'state');
  box.append(hiveArt(), element('h1', 'No runs yet'),
    element('p', 'The hive is quiet. Start a run from your terminal or coding agent and it will appear here automatically.'),
    element('code', 'agent-hive run "Describe your change"'));
  return box;
}

export function ErrorState(onRetry) {
  const box = element('section', undefined, 'state');
  const retry = element('button', 'Try again', 'button');
  retry.type = 'button';
  retry.addEventListener('click', () => onRetry());
  box.append(hiveArt(), element('h1', 'Can’t reach the dashboard server'),
    element('p', 'Check that agent-hive ui is still running. This page retries automatically.'), retry);
  return box;
}

export function NotFoundState(id, latestId) {
  const box = element('section', undefined, 'state');
  box.append(hiveArt(), element('h1', 'Run not found'),
    element('p', `No run with ID “${id.length > 80 ? id.slice(0, 77) + '…' : id}” exists in this data directory.`));
  if (latestId) {
    const link = element('a', 'Open the latest run', 'button');
    link.href = '#' + latestId;
    box.append(link);
  }
  return box;
}
