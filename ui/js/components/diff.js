import { disclosure, element, outputBlock, panel } from '../dom.js';
import { diffFiles, parseDiffLines, plural } from '../format.js';

const MAX_DIFF_LINES = 5000;

function DiffView(text) {
  const lines = parseDiffLines(text);
  const wrap = element('div');
  const files = diffFiles(lines);
  if (files.length) {
    const list = element('ul', undefined, 'diff-files');
    list.setAttribute('aria-label', 'Files in diff');
    for (const file of files) {
      const row = element('li');
      row.append(element('span', file.name, 'name'), element('span', `+${file.add}`, 'add'), element('span', `−${file.del}`, 'del'));
      list.append(row);
    }
    wrap.append(list);
  }
  const pre = element('pre', undefined, 'diff');
  pre.tabIndex = 0;
  pre.dataset.focusKey = 'diff';
  pre.setAttribute('aria-label', 'Working tree diff');
  for (const { line, kind } of lines.slice(0, MAX_DIFF_LINES)) {
    pre.append(element('span', line || ' ', 'diff-line ' + kind));
  }
  wrap.append(pre);
  if (lines.length > MAX_DIFF_LINES) wrap.append(element('p', `Showing the first ${MAX_DIFF_LINES} of ${lines.length} lines.`, 'card-note'));
  return wrap;
}

export function ChangesPanel({ components, changes, implementation }) {
  const files = new Set(components.flatMap(component => component.files ?? []));
  const children = [];
  if (components.length) {
    const list = element('ul', undefined, 'components');
    for (const component of components) {
      const item = element('li', undefined, 'component');
      item.append(element('h3', component.name), element('p', component.summary ?? '', 'card-note preserve'));
      if (component.files?.length) {
        const fileList = element('ul', undefined, 'file-list');
        fileList.setAttribute('aria-label', 'Files');
        fileList.append(...component.files.map(file => element('li', file)));
        item.append(fileList);
      }
      list.append(item);
    }
    children.push(list);
  }
  if (implementation) {
    children.push(disclosure('changes:notes', ['Implementation notes'], element('p', implementation, 'preserve')));
  }
  if (changes) {
    // The panel itself starts closed; once opened, the diff is what most readers want.
    children.push(disclosure('changes:diff', ['Working tree and diff'], DiffView(changes), { defaultOpen: true }));
  }
  const meta = components.length ? plural(files.size, 'file') : '';
  return panel('panel:changes', 'Changed components', meta, children);
}

export function BaselinePanel({ baseline }) {
  return panel('panel:baseline', 'Working tree at start', '', [outputBlock(baseline, 'out:baseline', 'Working tree at start')]);
}
