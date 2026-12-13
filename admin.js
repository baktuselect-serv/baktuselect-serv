(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const TABLES = [
    ["services", "Services"], ["projects", "Réalisations"], ["project_photos", "Photos"],
    ["inspections", "Inspections"], ["quotes", "Devis"], ["messages", "Messages"],
    ["social_settings", "Réseaux sociaux"], ["translations", "Traductions"], ["site_visits", "Visites"]
  ];
  let supabase = null, activeTable = "services";

  function getSupabaseConfig() {
    return [
      window.SUPABASE_URL, window.SUPABASE_ANON_KEY,
      window.supabaseUrl, window.supabaseAnonKey,
      window.SUPABASE_CONFIG && window.SUPABASE_CONFIG.url,
      window.SUPABASE_CONFIG && window.SUPABASE_CONFIG.anonKey
    ];
  }
  function initClient() {
    const c = getSupabaseConfig();
    const url = c[0] || c[2] || c[4];
    const key = c[1] || c[3] || c[5];
    if (!url || !key || !window.supabase || !window.supabase.createClient) {
      throw new Error("Configuration Supabase introuvable. Vérifiez supabase-config.js et le chargement de la bibliothèque Supabase.");
    }
    supabase = window.supabase.createClient(url, key, {
      auth: { persistSession: true, autoRefreshToken: true }
    });
  }
  function message(id, text, good = false) {
    const el = $(id);
    if (!el) return;
    el.textContent = text || "";
    el.style.color = good ? "#28734b" : "#a33";
  }
  async function isAuthorized() {
    const { data: userData, error: userError } = await supabase.auth.getUser();
    const user = userData && userData.user;
    if (userError || !user) return false;

    // L'appel de bootstrap est facultatif : son échec ne doit pas bloquer la vérification.
    try {
      await supabase.rpc("bootstrap_admin");
    } catch (_) {
      // La vérification is_admin ci-dessous reste obligatoire.
    }

    const { data, error } = await supabase.rpc("is_admin");
    if (error) {
      throw new Error("Impossible de vérifier les autorisations administrateur : " + error.message);
    }
    if (data !== true) return false;
    $("adminEmail").textContent = user.email || "Administrateur";
    return true;
  }
  function showDashboard() {
    $("loginPanel").classList.add("hidden");
    $("dashboard").classList.remove("hidden");
    $("logoutBtn").classList.remove("hidden");
    renderNavigation();
    loadStats();
    loadTable(activeTable);
  }
  function showLogin() {
    $("dashboard").classList.add("hidden");
    $("loginPanel").classList.remove("hidden");
    $("logoutBtn").classList.add("hidden");
  }
  function renderNavigation() {
    $("tableNav").innerHTML = "";
    TABLES.forEach(([table, label]) => {
      const b = document.createElement("button");
      b.className = "nav-btn" + (table === activeTable ? " active" : "");
      b.textContent = label;
      b.addEventListener("click", () => {
        activeTable = table;
        renderNavigation();
        loadTable(table);
      });
      $("tableNav").appendChild(b);
    });
  }
  async function loadStats() {
    const stats = $("stats");
    stats.innerHTML = "";
    for (const [table, label] of TABLES.slice(0, 4)) {
      let count = "—";
      try {
        const { count: n, error } = await supabase.from(table).select("*", { count: "exact", head: true });
        if (!error) count = n ?? 0;
      } catch (_) {}
      const card = document.createElement("div");
      card.className = "stat";
      const span = document.createElement("span");
      span.textContent = label;
      const strong = document.createElement("strong");
      strong.textContent = count;
      card.append(span, strong);
      stats.appendChild(card);
    }
  }
  function safeText(value) {
    if (value === null || value === undefined) return "";
    if (typeof value === "object") return JSON.stringify(value);
    return String(value);
  }
  async function loadTable(table) {
    $("tableTitle").textContent = TABLES.find(x => x[0] === table)?.[1] || table;
    $("tableDescription").textContent = "Données de la rubrique sélectionnée.";
    $("tableHead").innerHTML = "";
    $("tableBody").innerHTML = "";
    message("dataMessage", "Chargement…", true);
    const { data, error } = await supabase.from(table).select("*").limit(100);
    if (error) {
      message("dataMessage", "Lecture impossible : " + error.message);
      $("tableBody").innerHTML = '<tr><td class="empty">Vérifiez les tables et les règles RLS de Supabase.</td></tr>';
      return;
    }
    message("dataMessage", data.length + " élément(s) affiché(s), maximum 100.", true);
    if (!data.length) {
      $("tableBody").innerHTML = '<tr><td class="empty">Aucune donnée enregistrée dans cette rubrique.</td></tr>';
      return;
    }
    const keys = Object.keys(data[0]);
    const headRow = document.createElement("tr");
    keys.forEach(k => {
      const th = document.createElement("th");
      th.textContent = k;
      headRow.appendChild(th);
    });
    $("tableHead").appendChild(headRow);
    data.forEach(row => {
      const tr = document.createElement("tr");
      keys.forEach(k => {
        const td = document.createElement("td");
        td.textContent = safeText(row[k]);
        tr.appendChild(td);
      });
      $("tableBody").appendChild(tr);
    });
  }
  $("loginForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    message("loginMessage", "Vérification…", true);
    try {
      if (!supabase) initClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: $("email").value.trim(),
        password: $("password").value
      });
      if (error) throw error;
      if (!(await isAuthorized())) {
        await supabase.auth.signOut();
        throw new Error("Accès refusé : ce compte n'est pas autorisé à administrer BAKTUS ÉLECT.");
      }
      message("loginMessage", "");
      showDashboard();
    } catch (e) {
      message("loginMessage", e.message || "Erreur de connexion.");
    }
  });
  $("logoutBtn").addEventListener("click", async () => {
    if (supabase) await supabase.auth.signOut();
    showLogin();
  });
  $("refreshBtn").addEventListener("click", () => {
    loadTable(activeTable);
    loadStats();
  });
  try {
    initClient();
    supabase.auth.getSession().then(async ({ data }) => {
      if (data.session) {
        try {
          if (await isAuthorized()) showDashboard();
          else {
            await supabase.auth.signOut();
            showLogin();
          }
        } catch (_) {
          showLogin();
        }
      }
    }).catch((e) => {
      message("loginMessage", e.message || "Impossible de vérifier la session.");
    });
  } catch (e) {
    message("loginMessage", e.message);
  }
})();