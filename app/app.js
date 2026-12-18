
const $ = s => document.querySelector(s);
const cfg = window.SUPABASE_CONFIG || {};
const client = window.supabase?.createClient(cfg.url, cfg.anonKey);

const APP_URL = 'https://baktuselect-serv.github.io/baktuselect-serv/app/';

function showPanel(id) {
  document.querySelectorAll('.form-panel,.account-panel')
    .forEach(x => x.classList.remove('open'));
  $('#welcome').style.display = 'none';
  const el = $('#' + id);
  if (el) el.classList.add('open');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function backWelcome() {
  document.querySelectorAll('.form-panel,.account-panel')
    .forEach(x => x.classList.remove('open'));
  $('#welcome').style.display = 'block';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function note(id, message, ok = false) {
  const el = $(id);
  if (!el) return;
  el.textContent = message;
  el.style.color = ok ? '#16734f' : '#9b3038';
}

function friendly(e) {
  const m = e?.message || String(e || 'Erreur inconnue');

  if (/invalid login credentials/i.test(m))
    return 'Adresse e-mail ou mot de passe incorrect.';
  if (/email not confirmed/i.test(m))
    return 'Confirmez votre adresse e-mail avant de vous connecter.';
  if (/user already registered|already been registered|user already exists/i.test(m))
    return 'Cette adresse e-mail possède déjà un compte.';
  if (/password should be at least|weak password|password is too short/i.test(m))
    return 'Le mot de passe ne respecte pas les exigences affichées.';
  if (/otp_expired|token has expired|invalid token/i.test(m))
    return 'Ce lien a expiré ou a déjà été utilisé. Demandez un nouveau lien.';
  if (/failed to fetch|network/i.test(m))
    return 'Connexion Internet impossible. Réessayez.';
  return m;
}

function passwordChecks(v) {
  return {
    length: v.length >= 8,
    upper: /[A-Z]/.test(v),
    lower: /[a-z]/.test(v),
    number: /[0-9]/.test(v),
    special: /[^A-Za-z0-9]/.test(v)
  };
}

function passwordValid(v) {
  return Object.values(passwordChecks(v)).every(Boolean);
}

function renderPasswordRules() {
  const input = $('#signupPassword');
  if (!input) return;
  Object.entries(passwordChecks(input.value)).forEach(([k, ok]) => {
    const li = $(`[data-rule="${k}"]`);
    if (li) li.classList.toggle('valid', ok);
  });
}

function renderRecoveryRules() {
  const input = $('#recoveryPassword');
  if (!input) return;
  Object.entries(passwordChecks(input.value)).forEach(([k, ok]) => {
    const li = $(`[data-recovery-rule="${k}"]`);
    if (li) li.classList.toggle('valid', ok);
  });
}

$('#signupPassword')?.addEventListener('input', renderPasswordRules);
$('#recoveryPassword')?.addEventListener('input', renderRecoveryRules);

document.addEventListener('click', e => {
  const b = e.target.closest('[data-toggle-password]');
  if (!b) return;
  const input = $('#' + b.dataset.togglePassword);
  if (!input) return;
  const show = input.type === 'password';
  input.type = show ? 'text' : 'password';
  b.textContent = show ? 'Masquer' : 'Afficher';
  b.setAttribute('aria-label', show ? 'Masquer le mot de passe' : 'Afficher le mot de passe');
  b.setAttribute('aria-pressed', String(show));
});

function paintAccount(user) {
  const meta = user?.user_metadata || {};
  $('#clientName').textContent = meta.full_name || 'Client BAKTUS';
  $('#clientEmail').textContent = user?.email || '';
  $('#settingsForm').elements.name.value = meta.full_name || '';
  $('#settingsForm').elements.phone.value = meta.phone || '';
  $('#settingsForm').elements.email.value = user?.email || '';
  showPanel('account');
}

async function withBusy(form, buttonText, work) {
  const btn = form.querySelector('button[type="submit"]');
  const original = btn?.textContent;
  if (btn) {
    btn.disabled = true;
    btn.textContent = buttonText;
  }
  try {
    await work();
  } catch (err) {
    console.error(err);
    const ids = {
      signupForm: '#signupMsg',
      loginForm: '#loginMsg',
      recoverForm: '#recoverMsg',
      settingsForm: '#settingsMsg'
    };
    note(ids[form.id] || '#loginMsg', friendly(err));
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = original;
    }
  }
}

$('#signupForm').addEventListener('submit', async e => {
  e.preventDefault();
  const form = e.target;
  const f = new FormData(form);
  const password = String(f.get('password') || '');

  if (!passwordValid(password)) {
    renderPasswordRules();
    note('#signupMsg', 'Mot de passe incomplet : respectez les 5 exigences.');
    return;
  }
  if (!client) return note('#signupMsg', 'Configuration Supabase introuvable.');

  await withBusy(form, 'Création en cours…', async () => {
    note('#signupMsg', 'Création du compte en cours…');
    const { data, error } = await client.auth.signUp({
      email: String(f.get('email')).trim(),
      password,
      options: {
        data: {
          full_name: String(f.get('name')).trim(),
          phone: String(f.get('phone')).trim()
        }
      }
    });
    if (error) throw error;
    form.reset();
    renderPasswordRules();

    if (data.session && data.user) {
      paintAccount(data.user);
    } else {
      note('#signupMsg', 'Compte créé. Consultez votre Gmail pour confirmer votre adresse.', true);
      showPanel('login');
    }
  });
});

$('#loginForm').addEventListener('submit', async e => {
  e.preventDefault();
  const form = e.target;
  if (!client) return note('#loginMsg', 'Configuration Supabase introuvable.');
  const f = new FormData(form);

  await withBusy(form, 'Connexion…', async () => {
    note('#loginMsg', 'Connexion en cours…');
    const { data, error } = await client.auth.signInWithPassword({
      email: String(f.get('email')).trim(),
      password: f.get('password')
    });
    if (error) throw error;
    form.reset();
    paintAccount(data.user);
  });
});

$('#recoverForm').addEventListener('submit', async e => {
  e.preventDefault();
  const form = e.target;
  if (!client) return note('#recoverMsg', 'Configuration Supabase introuvable.');
  const email = String(new FormData(form).get('email')).trim();

  await withBusy(form, 'Envoi…', async () => {
    note('#recoverMsg', 'Envoi en cours…');
    const { error } = await client.auth.resetPasswordForEmail(email, {
      redirectTo: APP_URL
    });
    if (error) throw error;
    note('#recoverMsg', 'Consultez votre Gmail pour ouvrir le lien de récupération.', true);
  });
});

$('#settingsForm').addEventListener('submit', async e => {
  e.preventDefault();
  const f = new FormData(e.target);
  note('#settingsMsg', 'Enregistrement…');

  const { data, error } = await client.auth.updateUser({
    data: {
      full_name: String(f.get('name')).trim(),
      phone: String(f.get('phone')).trim()
    }
  });

  if (error) throw error;
  note('#settingsMsg', 'Vos informations ont été mises à jour.', true);
  paintAccount(data.user);
});

async function updatePassword(form, msgId) {
  const password = String(new FormData(form).get('password') || '');

  if (!passwordValid(password)) {
    if (form.id === 'newPasswordForm') renderRecoveryRules();
    note(msgId, 'Mot de passe incomplet : 8 caractères, majuscule, minuscule, chiffre et caractère spécial.');
    return;
  }

  const { data, error } = await client.auth.updateUser({ password });
  if (error) throw error;

  note(msgId, 'Mot de passe mis à jour avec succès.', true);
  form.reset();

  if (form.id === 'newPasswordForm') {
    setTimeout(() => {
      paintAccount(data.user);
    }, 1000);
  }
}

$('#passwordForm').addEventListener('submit', e => {
  e.preventDefault();
  updatePassword(e.target, '#passwordMsg').catch(err => note('#passwordMsg', friendly(err)));
});

$('#newPasswordForm').addEventListener('submit', e => {
  e.preventDefault();
  updatePassword(e.target, '#newPasswordMsg').catch(err => note('#newPasswordMsg', friendly(err)));
});

$('#logoutBtn').addEventListener('click', async () => {
  await client?.auth.signOut();
  showPanel('login');
  note('#loginMsg', 'Vous êtes déconnecté.', true);
});

function showSettings() {
  showPanel('settings');
}

// Récupération et restauration de session
(async () => {
  try {
    if (!client) {
      backWelcome();
      return;
    }

    const params = new URLSearchParams(location.search);
    const code = params.get('code');

    if (code) {
      const { error } = await client.auth.exchangeCodeForSession(code);
      if (error) throw error;
      history.replaceState({}, '', location.pathname);
      showPanel('newPassword');
      return;
    }

    const hash = new URLSearchParams(location.hash.slice(1));

    if (hash.get('error')) {
      throw new Error(hash.get('error_description') || 'Lien de récupération invalide ou expiré.');
    }

    if (hash.get('access_token') && hash.get('refresh_token')) {
      const { error } = await client.auth.setSession({
        access_token: hash.get('access_token'),
        refresh_token: hash.get('refresh_token')
      });
      if (error) throw error;

      history.replaceState({}, '', location.pathname);

      if (hash.get('type') === 'recovery') {
        showPanel('newPassword');
        return;
      }
    }

    const { data, error } = await client.auth.getSession();
    if (error) throw error;

    if (data.session?.user) {
      paintAccount(data.session.user);
    } else {
      backWelcome();
    }
  } catch (err) {
    console.error('Erreur BAKTUS CLIENT :', err);
    backWelcome();
    note('#loginMsg', friendly(err));
  }
})();
