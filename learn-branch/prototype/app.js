const modal = document.querySelector('#create-modal');
const createForm = document.querySelector('#create-session-form');
const nameInput = document.querySelector('#session-name');
const createSubmit = document.querySelector('#create-submit');
const templateButtons = document.querySelectorAll('[data-template]');
const sessionList = document.querySelector('#session-list');
const toast = document.querySelector('#toast');
const appBody = document.querySelector('#app-body');
const pages = document.querySelectorAll('[data-page]');
const nodeSearch = document.querySelector('#node-search');
const resultSort = document.querySelector('#result-sort');
const resultList = document.querySelector('#result-list');
const resultCount = document.querySelector('#result-count');
const dateFilter = document.querySelector('#date-filter');
const noteTitle = document.querySelector('#note-title');
const noteBody = document.querySelector('#note-body');

const nodes = {
  root: { title: 'Transformer Learning', short: 'Root', path: 'Root', sourcePath: 'Root / Source' },
  branch1: {
    title: 'Attention Foundations',
    short: 'Branch1',
    path: 'Root / Branch1',
    sourcePath: 'Root / Branch1 / Source',
  },
  branch2: {
    title: 'Multi-Head Attention',
    short: 'Branch2',
    path: 'Root / Branch2',
    sourcePath: 'Root / Branch2 / Source',
  },
  current: {
    title: 'Scaled Dot-Product Attention',
    short: 'Current',
    path: 'Root / Branch1 / Current',
    sourcePath: 'Root / Branch1 / Current / Source',
  },
};

const searchResults = [
  {
    id: 'current',
    title: 'Scaled Dot-Product Attention',
    path: 'Root / Branch1 / Current',
    age: '2h ago',
    days: 0,
    status: 'ready',
    type: 'explanation',
  },
  {
    id: 'branch2',
    title: 'Multi-Head Attention',
    path: 'Root / Branch1 / Node4',
    age: '1d ago',
    days: 1,
    status: 'todo',
    type: 'explanation',
  },
  {
    id: 'self',
    title: 'Self-Attention Mechanism',
    path: 'Root / Branch1 / Node2',
    age: '2d ago',
    days: 2,
    status: 'exploring',
    type: 'explanation',
  },
  {
    id: 'visual',
    title: 'Attention Visualization',
    path: 'Root / Branch1 / Node5',
    age: '3d ago',
    days: 3,
    status: 'todo',
    type: 'resource',
  },
  {
    id: 'rnn',
    title: 'Attention vs RNN',
    path: 'Root / Branch2 / Node1',
    age: '5d ago',
    days: 5,
    status: 'ready',
    type: 'question',
  },
];

let currentNodeId = 'current';
let currentSessionTitle = 'Transformer Learning';
let dynamicNodeCount = 0;
let childCount = 2;
let lastFocusedElement = null;
let toastTimer = null;
let filtersTouched = false;

function showToast(message) {
  window.clearTimeout(toastTimer);
  toast.textContent = message;
  toast.classList.add('is-visible');
  toastTimer = window.setTimeout(() => toast.classList.remove('is-visible'), 2400);
}

function showPage(pageName) {
  pages.forEach((page) => {
    page.hidden = page.dataset.page !== pageName;
  });
  appBody.classList.toggle('is-immersive', pageName !== 'home');
  document.querySelectorAll('.nav-item[data-nav]').forEach((item) => {
    const active =
      item.dataset.nav === pageName || (pageName === 'detail' && item.dataset.nav === 'map');
    item.classList.toggle('is-active', active);
    if (active) item.setAttribute('aria-current', 'page');
    else item.removeAttribute('aria-current');
  });
  if (pageName === 'search') {
    renderResults();
    window.requestAnimationFrame(() => nodeSearch.focus());
  }
}

function openCreateModal() {
  lastFocusedElement = document.activeElement;
  modal.classList.add('is-open');
  modal.setAttribute('aria-hidden', 'false');
  window.requestAnimationFrame(() => nameInput.focus());
}

function closeCreateModal() {
  modal.classList.remove('is-open');
  modal.setAttribute('aria-hidden', 'true');
  if (lastFocusedElement instanceof HTMLElement) lastFocusedElement.focus();
}

function updateSubmitState() {
  createSubmit.disabled = nameInput.value.trim().length === 0;
}

function selectNode(nodeId) {
  currentNodeId = nodeId;
  const node = nodes[nodeId] ?? nodes.current;
  document
    .querySelectorAll('.node-hit')
    .forEach((item) => item.classList.toggle('is-selected', item.dataset.node === nodeId));
  document.querySelectorAll('[data-node-title]').forEach((item) => (item.textContent = node.title));
  document.querySelectorAll('[data-node-path]').forEach((item) => (item.textContent = node.path));
  document
    .querySelectorAll('[data-source-path]')
    .forEach((item) => (item.textContent = node.sourcePath));
  document.querySelectorAll('[data-node-short]').forEach((item) => (item.textContent = node.short));
}

function openEditor(sourceMode = false) {
  const node = nodes[currentNodeId] ?? nodes.current;
  noteTitle.value = sourceMode ? `${node.title} — Source` : node.title;
  document.querySelector('[data-editor-path]').textContent = sourceMode
    ? node.sourcePath
    : node.path;
  showPage('editor');
}

function addGraphBranch(title) {
  dynamicNodeCount += 1;
  childCount += 1;
  const id = `branch-${dynamicNodeCount}`;
  const x = 300 + (dynamicNodeCount % 2) * 100;
  const y = 390 + Math.floor((dynamicNodeCount - 1) / 2) * 48;
  nodes[id] = {
    title,
    short: title,
    path: `Root / Branch1 / Current / ${title}`,
    sourcePath: `Root / Branch1 / Current / ${title} / Source`,
  };

  const svgNs = 'http://www.w3.org/2000/svg';
  const group = document.createElementNS(svgNs, 'g');
  const edge = document.createElementNS(svgNs, 'path');
  const nodeGroup = document.createElementNS(svgNs, 'g');
  const circle = document.createElementNS(svgNs, 'circle');
  const label = document.createElementNS(svgNs, 'text');
  edge.setAttribute('d', `M147 375 ${x - 15} ${y}`);
  edge.setAttribute('fill', 'none');
  edge.setAttribute('stroke', '#111');
  edge.setAttribute('stroke-width', '1.5');
  nodeGroup.classList.add('node-hit');
  nodeGroup.dataset.node = id;
  nodeGroup.setAttribute('role', 'button');
  nodeGroup.setAttribute('tabindex', '0');
  nodeGroup.setAttribute('transform', `translate(${x} ${y})`);
  circle.classList.add('node-body', 'node-todo');
  circle.setAttribute('r', '14');
  label.setAttribute('x', '23');
  label.setAttribute('y', '5');
  label.textContent = title;
  nodeGroup.append(circle, label);
  group.append(edge, nodeGroup);
  document.querySelector('#dynamic-nodes').append(group);
  nodeGroup.addEventListener('click', () => selectNode(id));
  nodeGroup.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') selectNode(id);
  });
  document
    .querySelectorAll('[data-child-count]')
    .forEach((item) => (item.textContent = String(childCount)));
  selectNode(id);
  showPage('map');
  showToast(`Branch “${title}” created.`);
}

function renderResults() {
  const query = nodeSearch.value.trim().toLowerCase();
  const statuses = [...document.querySelectorAll('[data-status-filter]:checked')].map(
    (item) => item.value
  );
  const types = [...document.querySelectorAll('[data-type-filter]:checked')].map(
    (item) => item.value
  );
  const dayLimit = dateFilter.value === 'all' ? Infinity : Number(dateFilter.value);
  let visible = searchResults.filter((item) => item.title.toLowerCase().includes(query));
  if (filtersTouched && statuses.length)
    visible = visible.filter((item) => statuses.includes(item.status));
  if (filtersTouched && types.length) visible = visible.filter((item) => types.includes(item.type));
  if (dayLimit !== Infinity) visible = visible.filter((item) => item.days <= dayLimit);
  if (resultSort.value === 'newest') visible.sort((a, b) => a.days - b.days);

  resultList.replaceChildren();
  visible.forEach((item, index) => {
    const button = document.createElement('button');
    button.className = `result-card${index === 0 ? ' is-selected' : ''}`;
    button.type = 'button';
    button.innerHTML = `
      <i class="result-status ${item.status}" aria-hidden="true"></i>
      <span class="result-copy"><strong></strong><small></small></span>
      <span class="result-age"></span>
    `;
    button.querySelector('strong').textContent = item.title;
    button.querySelector('small').textContent = item.path;
    button.querySelector('.result-age').textContent = item.age;
    button.addEventListener('click', () => {
      if (!nodes[item.id]) {
        nodes[item.id] = {
          title: item.title,
          short: item.title,
          path: item.path,
          sourcePath: `${item.path} / Source`,
        };
      }
      selectNode(item.id);
      showPage('detail');
    });
    resultList.append(button);
  });
  resultCount.textContent = String(visible.length);
}

document.querySelectorAll('[data-page-link]').forEach((button) => {
  button.addEventListener('click', () => showPage(button.dataset.pageLink));
});

document.querySelectorAll('.nav-item[data-nav]').forEach((button) => {
  button.addEventListener('click', () => {
    if (button.dataset.nav === 'settings')
      showToast('Settings are outside this six-screen prototype.');
    else if (button.dataset.nav === 'notes') openEditor();
    else showPage(button.dataset.nav);
  });
});

document
  .querySelector('.sidebar-help')
  .addEventListener('click', () =>
    showToast('Choose a session, explore the map, or create a new session.')
  );
document
  .querySelectorAll('[data-open-create]')
  .forEach((button) => button.addEventListener('click', openCreateModal));
document
  .querySelectorAll('[data-close-create]')
  .forEach((button) => button.addEventListener('click', closeCreateModal));
nameInput.addEventListener('input', updateSubmitState);

templateButtons.forEach((button) => {
  button.addEventListener('click', () => {
    templateButtons.forEach((item) => {
      const isSelected = item === button;
      item.classList.toggle('is-selected', isSelected);
      item.setAttribute('aria-pressed', String(isSelected));
    });
  });
});

createForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const title = nameInput.value.trim();
  if (!title) return;
  const card = document.createElement('button');
  card.className = 'session-card';
  card.type = 'button';
  card.innerHTML = `
    <span class="session-card__copy"><strong></strong><small>0 nodes&nbsp;&nbsp;•&nbsp;&nbsp;just now</small></span>
    <span class="kebab" aria-label="Session menu">⋮</span>
  `;
  card.querySelector('strong').textContent = title;
  sessionList.prepend(card);
  currentSessionTitle = title;
  document.querySelector('.map-session-title').textContent = currentSessionTitle;
  closeCreateModal();
  createForm.reset();
  updateSubmitState();
  templateButtons[0].click();
  showToast(`Session “${title}” created.`);
});

sessionList.addEventListener('click', (event) => {
  const card = event.target.closest('.session-card');
  if (!card) return;
  currentSessionTitle = card.querySelector('strong').textContent;
  document.querySelector('.map-session-title').textContent = currentSessionTitle;
  showPage('map');
});

document.querySelectorAll('.node-hit').forEach((node) => {
  node.addEventListener('click', () => selectNode(node.dataset.node));
  node.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') selectNode(node.dataset.node);
  });
});

document
  .querySelectorAll('[data-open-note]')
  .forEach((button) => button.addEventListener('click', () => openEditor(false)));
document
  .querySelectorAll('[data-open-source]')
  .forEach((button) => button.addEventListener('click', () => openEditor(true)));
document.querySelectorAll('[data-branch-form]').forEach((form) => {
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const input = form.querySelector('input');
    const value = input.value.trim();
    if (!value) {
      input.focus();
      return;
    }
    document.querySelectorAll('[data-branch-form] input').forEach((item) => (item.value = ''));
    addGraphBranch(value);
  });
});

document.querySelector('[data-quick-branch]').addEventListener('click', () => {
  showPage('detail');
  window.requestAnimationFrame(() =>
    document.querySelector('.detail-closeup [data-branch-form] input').focus()
  );
});

document.querySelectorAll('[data-format]').forEach((button) => {
  button.addEventListener('click', () => {
    const marker = button.dataset.format;
    const start = noteBody.selectionStart;
    const end = noteBody.selectionEnd;
    const selected = noteBody.value.slice(start, end);
    const replacement = marker.endsWith(' ')
      ? `${marker}${selected}`
      : `${marker}${selected}${marker}`;
    noteBody.setRangeText(replacement, start, end, 'end');
    noteBody.focus();
  });
});

document.querySelector('#save-note').addEventListener('click', () => {
  const node = nodes[currentNodeId] ?? nodes.current;
  node.title = noteTitle.value.trim() || node.title;
  selectNode(currentNodeId);
  showPage('detail');
  showToast('Node note saved.');
});

nodeSearch.addEventListener('input', renderResults);
resultSort.addEventListener('change', renderResults);
dateFilter.addEventListener('change', () => {
  filtersTouched = true;
  renderResults();
});
document.querySelectorAll('[data-status-filter], [data-type-filter]').forEach((input) => {
  input.addEventListener('change', () => {
    filtersTouched = true;
    renderResults();
  });
});
document.querySelector('#clear-filters').addEventListener('click', () => {
  document
    .querySelectorAll('[data-status-filter], [data-type-filter]')
    .forEach((input) => (input.checked = false));
  dateFilter.value = 'all';
  filtersTouched = false;
  renderResults();
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && modal.classList.contains('is-open')) closeCreateModal();
});

selectNode('current');
renderResults();
