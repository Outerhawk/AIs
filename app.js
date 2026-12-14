const form = document.getElementById('chatForm');
const input = document.getElementById('promptInput');
const messages = document.getElementById('messages');
const welcome = document.getElementById('welcome');
const chatArea = document.getElementById('chatArea');
const sendButton = form.querySelector('.send-button');
const names = ['ChatGPT', 'Gemini', 'Claude', 'Grok'];
const classes = ['chatgpt', 'gemini', 'claude', 'grok'];
const symbols = ['C', '✦', 'A', 'X'];

function addText(parent, tag, className, value) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  element.textContent = value;
  parent.appendChild(element);
  return element;
}

function addPhase(title) {
  addText(messages, 'div', 'phase-heading', title);
}

function addCouncilCards(results, phase) {
  const grid = document.createElement('div');
  grid.className = 'council-grid';
  results.forEach(result => {
    const index = Math.max(0, names.findIndex(name => name === result.name));
    const card = document.createElement('article');
    card.className = 'council-card';
    const head = document.createElement('div');
    head.className = 'council-head';
    const avatar = document.createElement('span');
    avatar.className = `avatar ${classes[index]}`;
    avatar.textContent = symbols[index];
    const title = document.createElement('b');
    title.textContent = result.name;
    const tag = document.createElement('span');
    tag.className = 'phase-tag';
    tag.textContent = result.ok ? phase : 'Not connected';
    head.append(avatar, title, tag);
    const body = document.createElement('p');
    body.textContent = result.ok ? result.text : (result.error || 'This provider is not configured.');
    card.append(head, body);
    grid.appendChild(card);
  });
  messages.appendChild(grid);
}

function addNotice(message, className = 'demo-warning') {
  addText(messages, 'div', className, message);
}

async function addPrompt(text) {
  const clean = text.trim();
  if (!clean || sendButton.disabled) return;

  welcome.hidden = true;
  addText(messages, 'div', 'user-message', clean);
  const rounds = Number(document.getElementById('rounds').value);
  const loading = addText(messages, 'div', 'demo-warning', 'Contacting the council… This can take a little while.');
  sendButton.disabled = true;
  input.disabled = true;

  try {
    const response = await fetch('/api/council', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ prompt: clean, rounds })
    });
    const data = await response.json().catch(() => ({}));
    loading.remove();

    if (data.opening?.length) {
      addPhase('ROUND 1 · INDEPENDENT OPENING ANSWERS');
      addCouncilCards(data.opening, 'Opening answer');
    }
    if (data.reviews?.length) {
      addPhase('ROUND 2 · REVIEW THE OTHER ANSWERS');
      addCouncilCards(data.reviews, 'Council review');
    }
    if (data.verdict) {
      const verdict = document.createElement('section');
      verdict.className = 'verdict';
      addText(verdict, 'h3', '', 'COUNCIL VERDICT');
      addText(verdict, 'p', '', data.verdict);
      messages.appendChild(verdict);
    }
    if (!response.ok) addNotice(data.error || 'The council could not complete this request. Check the backend setup.');
    else if (!data.opening?.some(item => item.ok)) addNotice('No provider returned an answer. Check the server-side API settings.');
    if (data.note) addNotice(data.note);
  } catch (error) {
    loading.remove();
    addNotice('Could not reach the backend. Make sure the site is deployed on Netlify and the /api/council function is available. Opening index.html directly will not run the backend.');
  } finally {
    sendButton.disabled = false;
    input.disabled = false;
    input.value = '';
    input.style.height = 'auto';
    input.focus();
    chatArea.scrollTop = chatArea.scrollHeight;
  }
}

form.addEventListener('submit', event => {
  event.preventDefault();
  addPrompt(input.value);
});

document.querySelectorAll('.suggestion').forEach(button => {
  button.addEventListener('click', () => addPrompt(button.dataset.prompt));
});

document.getElementById('newChat').addEventListener('click', () => {
  messages.replaceChildren();
  welcome.hidden = false;
  input.value = '';
  document.getElementById('sidebar').classList.remove('open');
});

document.getElementById('menuToggle').addEventListener('click', () => {
  document.getElementById('sidebar').classList.toggle('open');
});

input.addEventListener('input', () => {
  input.style.height = 'auto';
  input.style.height = `${Math.min(input.scrollHeight, 130)}px`;
});
