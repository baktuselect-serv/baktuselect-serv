
const $ = s => document.querySelector(s);
let welcomeIndex = 0;

function renderWelcome() {
  document.querySelectorAll('.welcome-step').forEach((p, i) => {
    p.classList.toggle('active', i === welcomeIndex);
  });
  $('#welcomePrev').disabled = welcomeIndex === 0;
  $('#welcomeNext').textContent =
    welcomeIndex === 1 ? 'Accéder à la connexion →' : 'Suivant →';
  $('#welcomeCount').textContent = `Étape ${welcomeIndex + 1} sur 2`;
}

function moveWelcome(delta) {
  if (delta > 0 && welcomeIndex === 1) {
    show('login');
    return;
  }
  welcomeIndex = Math.max(0, Math.min(1, welcomeIndex + delta));
  renderWelcome();
}

function show(id) {
  document.querySelectorAll('.panel').forEach(x => x.classList.remove('open'));
  const el = $('#' + id);
  if (el) {
    el.classList.add('open');
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}

function backToWelcome() {
  document.querySelectorAll('.panel').forEach(x => x.classList.remove('open'));
  document.querySelector('.hero').scrollIntoView({
    behavior: 'smooth',
    block: 'start'
  });
}

const cfg = window.SUPABASE_CONFIG || {};
const client = window.supabase?.createClient(cfg.url, cfg.anonKey);

$('#loginForm').addEventListener('submit', async e => {
  e.preventDefault();

  if (!client) {
    $('#loginMsg').textContent = 'Configuration Supabase introuvable.';
    return;
  }

  const f = new FormData(e.target);
  const { data, error } = await client.auth.signInWithPassword({
    email: f.get('email'),
    password: f.get('password')
  });

  if (error) {
    $('#loginMsg').textContent = error.message;
    return;
  }

  const { data: allowed, error: checkError } =
    await client.rpc('app_is_admin');

  if (checkError || allowed !== true) {
    await client.auth.signOut();
    $('#loginMsg').textContent =
      'Ce compte ne possède pas les droits administrateur de l’application.';
    return;
  }

  $('#loginMsg').textContent = '';
  $('#who').textContent =
    'Connecté : ' + (data.user?.email || 'administrateur');

  show('dashboard');
});

async function logout() {
  await client?.auth.signOut();
  show('login');
}

renderWelcome();
