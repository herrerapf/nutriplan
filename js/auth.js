/* ============================================
   NutriPlan — auth.js
   Login, registro, sesión, protección de rutas
   ============================================ */

/* ---- Protección de rutas ---- */
(function guardRoute() {
  const isLoginPage = window.location.pathname.endsWith('index.html') ||
                      window.location.pathname === '/' ||
                      window.location.pathname.endsWith('/');
  const user = DB.getCurrentUser();
  if (!user && !isLoginPage) {
    window.location.href = '../index.html';
  }
  if (user && isLoginPage) {
    window.location.href = 'pages/dashboard.html';
  }
})();

/* ---- Renderizar user card en sidebar ---- */
function renderUserCard() {
  const el = document.getElementById('user-card');
  if (!el) return;
  const user = DB.getCurrentUser();
  if (!user) return;
  el.innerHTML = `
    <div class="user-name">${user.name} ${user.lastname}</div>
    <div class="user-email">${user.email}</div>
  `;
}
document.addEventListener('DOMContentLoaded', renderUserCard);

/* ---- Login ---- */
function handleLogin() {
  const email    = document.getElementById('login-email')?.value.trim();
  const password = document.getElementById('login-password')?.value;
  const remember = document.getElementById('remember')?.checked;
  const errorEl  = document.getElementById('login-error');

  if (!email || !password) {
    showError(errorEl, 'Por favor completa todos los campos.');
    return;
  }

  const user = DB.getUserByEmail(email);
  if (!user || user.password !== password) {
    showError(errorEl, 'Correo o contraseña incorrectos.');
    return;
  }

  DB.setSession(user.id, remember);
  window.location.href = 'pages/dashboard.html';
}

/* ---- Login demo ---- */
function loginDemo() {
  const user = DB.getUserByEmail('demo@nutriplan.app');
  if (!user) { alert('Usuario demo no disponible.'); return; }
  DB.setSession(user.id, false);
  window.location.href = 'pages/dashboard.html';
}

/* ---- Registro ---- */
function handleRegister() {
  const name     = document.getElementById('reg-name')?.value.trim();
  const lastname = document.getElementById('reg-lastname')?.value.trim();
  const email    = document.getElementById('reg-email')?.value.trim();
  const password = document.getElementById('reg-password')?.value;
  const goal     = document.getElementById('reg-goal')?.value;
  const errorEl  = document.getElementById('register-error');
  const successEl= document.getElementById('register-success');

  hideEl(errorEl); hideEl(successEl);

  if (!name || !lastname || !email || !password) {
    showError(errorEl, 'Por favor completa todos los campos.');
    return;
  }
  if (password.length < 6) {
    showError(errorEl, 'La contraseña debe tener al menos 6 caracteres.');
    return;
  }
  if (!email.includes('@')) {
    showError(errorEl, 'Ingresa un correo electrónico válido.');
    return;
  }

  const result = DB.createUser({ name, lastname, email, password, goal });
  if (!result.ok) {
    showError(errorEl, result.error);
    return;
  }

  showSuccess(successEl, '¡Cuenta creada! Ahora puedes iniciar sesión.');
  setTimeout(() => showTab('login'), 1500);
}

/* ---- Logout ---- */
function logout() {
  DB.clearSession();
  window.location.href = '../index.html';
}

/* ---- Tabs login/register ---- */
function showTab(tab) {
  document.querySelectorAll('.form-panel').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  document.getElementById('panel-' + tab)?.classList.add('active');
  document.getElementById('tab-' + tab)?.classList.add('active');
}

/* ---- Toggle password visibility ---- */
function togglePw(inputId, btn) {
  const input = document.getElementById(inputId);
  if (!input) return;
  input.type = input.type === 'password' ? 'text' : 'password';
  btn.style.opacity = input.type === 'text' ? '1' : '0.5';
}

/* ---- Password strength indicator ---- */
const pwInput = document.getElementById('reg-password');
if (pwInput) {
  pwInput.addEventListener('input', function() {
    const bar = document.getElementById('pw-strength');
    if (!bar) return;
    const v = this.value;
    let strength = 0;
    if (v.length >= 6) strength++;
    if (v.length >= 10) strength++;
    if (/[A-Z]/.test(v)) strength++;
    if (/[0-9]/.test(v)) strength++;
    if (/[^A-Za-z0-9]/.test(v)) strength++;

    const colors = ['','#B85050','#C48A2A','#C48A2A','#4A9B6F','#4A9B6F'];
    const widths = ['0%','25%','45%','65%','85%','100%'];
    bar.style.background = colors[strength] || '#DAE8F5';
    bar.style.setProperty('--w', widths[strength]);
    bar.style.width = widths[strength];
  });
}

/* ---- Helpers ---- */
function showError(el, msg) {
  if (!el) return;
  el.textContent = msg;
  el.classList.remove('hidden');
}
function showSuccess(el, msg) {
  if (!el) return;
  el.textContent = msg;
  el.classList.remove('hidden');
}
function hideEl(el) {
  if (el) el.classList.add('hidden');
}

/* ---- Enter key en login ---- */
document.addEventListener('keydown', e => {
  if (e.key === 'Enter') {
    const activePanel = document.querySelector('.form-panel.active');
    if (activePanel?.id === 'panel-login') handleLogin();
    if (activePanel?.id === 'panel-register') handleRegister();
  }
});