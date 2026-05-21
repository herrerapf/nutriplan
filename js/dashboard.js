/* ============================================
   NutriPlan — dashboard.js
   ============================================ */

document.addEventListener('DOMContentLoaded', () => {
  const user = DB.getCurrentUser();
  if (!user) return;

  setGreeting(user);
  renderStats(user);
  renderMacroChart(user);
  renderDonut(user);
  renderTodayMeals(user);
  renderGoals(user);
  renderShoppingPreview(user);
});

function setGreeting(user) {
  const h = new Date().getHours();
  const greet = h < 12 ? 'Buenos días' : h < 18 ? 'Buenas tardes' : 'Buenas noches';
  const el = document.getElementById('greeting');
  if (el) el.textContent = greet + ', ' + user.name + ' ';

  const badge = document.getElementById('date-badge');
  if (badge) {
    badge.textContent = new Date().toLocaleDateString('es-CO', { weekday:'long', day:'numeric', month:'long' });
  }
}

function getWeekStats(user) {
  const wk = DB.getWeekKey();
  const plan = DB.getMealPlan(user.id, wk);
  let totalKcal = 0, totalMeals = 0, scores = [], plannedDays = 0;
  for (let d = 0; d < 7; d++) {
    let dayHasMeal = false;
    for (const mt of ['desayuno','almuerzo','cena','snack']) {
      const rid = plan[d][mt];
      if (!rid) continue;
      const r = RECIPES.find(x => x.id === rid);
      if (!r) continue;
      totalKcal += r.kcal;
      totalMeals++;
      scores.push(r.score);
      dayHasMeal = true;
    }
    if (dayHasMeal) plannedDays++;
  }
  const avgScore = scores.length ? Math.round(scores.reduce((a,b)=>a+b,0)/scores.length) : 0;
  const avgKcal  = plannedDays ? Math.round(totalKcal / plannedDays) : 0;
  return { totalMeals, avgScore, avgKcal, plannedDays };
}

function renderStats(user) {
  const { totalMeals, avgScore, avgKcal, plannedDays } = getWeekStats(user);
  const shopping = DB.getShopping(user.id);
  const pending = shopping.filter(i => !i.checked).length;

  const html = `
    <div class="stat-card">
      <div class="stat-label">Balance semanal</div>
      <div class="stat-value" style="color:${getScoreColor(avgScore)}">${avgScore}%</div>
      <div class="stat-sub" style="color:${getScoreColor(avgScore)}">${getScoreLabel(avgScore)}</div>
    </div>
    <div class="stat-card">
      <div class="stat-label">Calorías prom/día</div>
      <div class="stat-value">${avgKcal.toLocaleString('es-CO')}</div>
      <div class="stat-sub">Meta: ${user.calorieGoal.toLocaleString('es-CO')} kcal</div>
    </div>
    <div class="stat-card">
      <div class="stat-label">Comidas planeadas</div>
      <div class="stat-value">${totalMeals}<span style="font-size:14px;font-weight:400;color:var(--text-hint)">/21</span></div>
      <div class="stat-sub">${21-totalMeals} sin asignar</div>
    </div>
    <div class="stat-card">
      <div class="stat-label">Lista de compras</div>
      <div class="stat-value" style="color:var(--green-500)">${pending}</div>
      <div class="stat-sub" style="color:var(--green-400)">ítems pendientes</div>
    </div>
  `;
  const el = document.getElementById('stats-row');
  if (el) el.innerHTML = html;
}

function getWeekMacros(user) {
  const wk = DB.getWeekKey();
  const plan = DB.getMealPlan(user.id, wk);
  let protein=0, carbs=0, fat=0, fiber=0, days=0;
  for (let d=0; d<7; d++) {
    let dayHas = false;
    for (const mt of ['desayuno','almuerzo','cena','snack']) {
      const rid = plan[d][mt];
      if (!rid) continue;
      const r = RECIPES.find(x => x.id===rid);
      if (!r) continue;
      protein += r.protein; carbs += r.carbs; fat += r.fat; fiber += r.fiber;
      dayHas = true;
    }
    if (dayHas) days++;
  }
  if (!days) return { protein:0, carbs:0, fat:0, fiber:0 };
  return {
    protein: Math.round(protein/days),
    carbs: Math.round(carbs/days),
    fat: Math.round(fat/days),
    fiber: Math.round(fiber/days)
  };
}

function renderMacroChart(user) {
  const macros = getWeekMacros(user);
  const goals = { protein: user.proteinGoal, carbs: user.carbGoal, fat: user.fatGoal, fiber: user.fiberGoal };
  const labels = { protein:'Proteínas', carbs:'Carbohidratos', fat:'Grasas', fiber:'Fibra' };

  let html = '';
  for (const key of ['protein','carbs','fat','fiber']) {
    const pct = Math.min(100, Math.round((macros[key] / goals[key]) * 100));
    const color = getScoreColor(pct >= 80 ? 85 : pct >= 50 ? 65 : 40);
    html += `
      <div class="macro-row">
        <div class="macro-label">${labels[key]}</div>
        <div class="bar-bg"><div class="bar" style="width:${pct}%;background:${color}"></div></div>
        <div class="macro-val">${macros[key]}g</div>
      </div>`;
  }
  const el = document.getElementById('macro-chart');
  if (el) el.innerHTML = html;
}

function renderDonut(user) {
  const macros = getWeekMacros(user);
  const total = macros.protein * 4 + macros.carbs * 4 + macros.fat * 9;
  if (!total) return;

  const segments = [
    { label:'Carbohidratos', val: macros.carbs * 4, color:'#52B06E' },
    { label:'Proteínas',     val: macros.protein * 4, color:'#3A9558' },
    { label:'Grasas',        val: macros.fat * 9, color:'#C48A2A' },
  ];

  const cx=70, cy=70, r=52, inner=34;
  let angle = -Math.PI/2;
  let paths = '';
  segments.forEach(seg => {
    const sweep = (seg.val/total) * Math.PI * 2;
    const x1 = cx + r * Math.cos(angle);
    const y1 = cy + r * Math.sin(angle);
    const x2 = cx + r * Math.cos(angle + sweep);
    const y2 = cy + r * Math.sin(angle + sweep);
    const xi1 = cx + inner * Math.cos(angle);
    const yi1 = cy + inner * Math.sin(angle);
    const xi2 = cx + inner * Math.cos(angle + sweep);
    const yi2 = cy + inner * Math.sin(angle + sweep);
    const large = sweep > Math.PI ? 1 : 0;
    paths += `<path d="M ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2} L ${xi2} ${yi2} A ${inner} ${inner} 0 ${large} 0 ${xi1} ${yi1} Z" fill="${seg.color}"/>`;
    angle += sweep;
  });

  const svg = `<svg class="donut-svg" viewBox="0 0 140 140">
    ${paths}
    <text x="70" y="66" text-anchor="middle" font-size="18" font-weight="600" fill="#1A3A5C">${total > 0 ? Math.round(total/7) : 0}</text>
    <text x="70" y="80" text-anchor="middle" font-size="10" fill="#6A8FAA">kcal/día</text>
  </svg>`;

  const legend = segments.map(s => `
    <div class="donut-item">
      <div class="donut-item-left"><div class="donut-dot" style="background:${s.color}"></div>${s.label}</div>
      <div class="donut-val">${Math.round(s.val/total*100)}%</div>
    </div>`).join('');

  const el = document.getElementById('donut-wrap');
  if (el) el.innerHTML = svg + `<div class="donut-legend">${legend}</div>`;
}

function renderTodayMeals(user) {
  const wk = DB.getWeekKey();
  const plan = DB.getMealPlan(user.id, wk);
  const today = (new Date().getDay() + 6) % 7;
  const dayPlan = plan[today];
  const mealTypes = ['desayuno','almuerzo','cena','snack'];
  const labels = { desayuno:'Desayuno', almuerzo:'Almuerzo', cena:'Cena', snack:'Snack' };

  let html = '';
  let hasMeals = false;
  mealTypes.forEach(mt => {
    const rid = dayPlan[mt];
    if (!rid) return;
    const r = RECIPES.find(x => x.id===rid);
    if (!r) return;
    hasMeals = true;
    const sc = getScoreClass(r.score);
    html += `
      <div class="today-meal-item">
        <div class="meal-name-row">
          <span class="meal-type-label">${labels[mt]}</span>
          <span class="score-badge ${sc}" style="font-size:10px;padding:2px 6px;border-radius:20px">${r.emoji} ${r.name}</span>
        </div>
        <span class="meal-kcal">${r.kcal} kcal</span>
      </div>`;
  });

  if (!hasMeals) html = `<p style="font-size:13px;color:var(--text-hint);padding:1rem 0">No hay comidas planeadas para hoy. <a href="plan.html" style="color:var(--green-500)">Agregar →</a></p>`;

  const el = document.getElementById('today-meals');
  if (el) el.innerHTML = html;
}

function renderGoals(user) {
  const macros = getWeekMacros(user);
  const items = [
    { label:'Proteínas', cur:macros.protein, goal:user.proteinGoal, unit:'g' },
    { label:'Carbohidratos', cur:macros.carbs, goal:user.carbGoal, unit:'g' },
    { label:'Grasas', cur:macros.fat, goal:user.fatGoal, unit:'g' },
    { label:'Fibra', cur:macros.fiber, goal:user.fiberGoal, unit:'g' },
  ];
  let html = '';
  items.forEach(({ label, cur, goal, unit }) => {
    const pct = Math.min(100, Math.round((cur/goal)*100));
    const color = getScoreColor(pct >= 80 ? 85 : pct >= 50 ? 65 : 40);
    html += `
      <div class="goal-item">
        <div class="goal-header">
          <span>${label}</span>
          <span class="goal-pct">${cur}${unit} / ${goal}${unit}</span>
        </div>
        <div class="bar-bg"><div class="bar" style="width:${pct}%;background:${color}"></div></div>
      </div>`;
  });
  const el = document.getElementById('goals-progress');
  if (el) el.innerHTML = html;
}

function renderShoppingPreview(user) {
  const list = DB.getShopping(user.id).slice(0,6);
  if (!list.length) {
    const el = document.getElementById('shopping-preview');
    if (el) el.innerHTML = `<p style="font-size:13px;color:var(--text-hint);padding:.5rem 0">Lista vacía. <a href="plan.html" style="color:var(--green-500)">Genera desde el plan →</a></p>`;
    return;
  }
  const html = list.map(i => `
    <div class="shop-item-row">
      <div class="shop-dot" style="background:${i.checked ? '#9BB8CC' : '#4A90C4'}"></div>
      <span style="${i.checked ? 'text-decoration:line-through;color:var(--text-hint)' : ''}">${i.name}</span>
      <span class="shop-qty">${i.qty}</span>
    </div>`).join('');
  const el = document.getElementById('shopping-preview');
  if (el) el.innerHTML = html;
}

function showToast(msg) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 3000);
}