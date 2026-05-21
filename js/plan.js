/* ============================================
   NutriPlan — plan.js
   ============================================ */

let currentWeekKey = DB.getWeekKey();
let pendingCell = null;

document.addEventListener('DOMContentLoaded', () => {
  renderWeekLabel();
  renderPlanGrid();
});

function renderWeekLabel() {
  const el = document.getElementById('week-label');
  if (el) el.textContent = DB.formatWeekLabel(currentWeekKey);
}

function changeWeek(offset) {
  currentWeekKey = DB.offsetWeekKey(currentWeekKey, offset);
  renderWeekLabel();
  renderPlanGrid();
  document.getElementById('day-detail').style.display = 'none';
}

function renderPlanGrid() {
  const user = DB.getCurrentUser();
  const plan = DB.getMealPlan(user.id, currentWeekKey);
  const days = DB.getWeekDates(currentWeekKey);
  const today = DB.getWeekKey() === currentWeekKey ? (new Date().getDay() + 6) % 7 : -1;
  const mealTypes = ['desayuno','almuerzo','cena'];
  const dayNames = ['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'];

  let html = '';
  // Header row
  html += `<div class="plan-gh corner"></div>`;
  days.forEach((d, i) => {
    const isToday = i === today;
    const label = dayNames[i] + ' ' + d.getDate();
    html += `<div class="plan-gh${isToday?' today':''}">${label}</div>`;
  });

  mealTypes.forEach(mt => {
    html += `<div class="plan-row-label">${mt}</div>`;
    for (let d = 0; d < 7; d++) {
      const rid = plan[d][mt];
      const r = rid ? RECIPES.find(x => x.id === rid) : null;
      if (r) {
        const sc = getScoreClass(r.score);
        html += `<div class="plan-cell">
          <div class="meal-chip ${sc}" onclick="openDayDetail(${d})">
            <div class="meal-chip-name">${r.emoji} ${r.name}</div>
            <div class="meal-chip-score">${r.kcal} kcal · ${r.score}%</div>
            <button class="meal-chip-del" onclick="event.stopPropagation();removeMeal(${d},'${mt}')" title="Quitar">✕</button>
          </div>
        </div>`;
      } else {
        html += `<div class="plan-cell">
          <div class="empty-chip" onclick="openMealModal(${d},'${mt}')">
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.5"><line x1="7" y1="2" x2="7" y2="12"/><line x1="2" y1="7" x2="12" y2="7"/></svg>
          </div>
        </div>`;
      }
    }
  });

  const el = document.getElementById('plan-grid');
  if (el) { el.innerHTML = html; el.style.gridTemplateColumns = '80px repeat(7, minmax(0,1fr))'; }
}

function openDayDetail(dayIdx) {
  const user = DB.getCurrentUser();
  const plan = DB.getMealPlan(user.id, currentWeekKey);
  const days = DB.getWeekDates(currentWeekKey);
  const dayNames = ['Lunes','Martes','Miércoles','Jueves','Viernes','Sábado','Domingo'];
  const mealTypes = ['desayuno','almuerzo','cena'];
  const labels = { desayuno:'Desayuno', almuerzo:'Almuerzo', cena:'Cena' };

  document.getElementById('detail-title').textContent = dayNames[dayIdx] + ' ' + days[dayIdx].getDate();

  let totalKcal=0, totalP=0, totalC=0, totalF=0, scores=[];
  let mealsHtml = '';

  mealTypes.forEach(mt => {
    const rid = plan[dayIdx][mt];
    const r = rid ? RECIPES.find(x => x.id===rid) : null;
    if (!r) {
      mealsHtml += `<div style="display:flex;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid var(--border-light);font-size:13px">
        <span style="width:90px;color:var(--text-hint);font-size:11px">${labels[mt]}</span>
        <a href="#" onclick="event.preventDefault();openMealModal(${dayIdx},'${mt}')" style="color:var(--blue-400);font-size:12px">+ Agregar</a>
      </div>`;
      return;
    }
    totalKcal+=r.kcal; totalP+=r.protein; totalC+=r.carbs; totalF+=r.fat; scores.push(r.score);
    const sc = getScoreClass(r.score);
    mealsHtml += `<div style="display:flex;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid var(--border-light)">
      <span style="width:90px;font-size:11px;color:var(--text-hint)">${labels[mt]}</span>
      <span style="font-size:13px">${r.emoji} ${r.name}</span>
      <span class="score-badge ${sc}" style="font-size:10px;padding:2px 7px;border-radius:20px;margin-left:auto">${r.score}%</span>
      <span style="font-size:11px;color:var(--text-hint)">${r.kcal} kcal</span>
    </div>`;
  });

  const avgScore = scores.length ? Math.round(scores.reduce((a,b)=>a+b,0)/scores.length) : 0;
  const summaryHtml = `
    <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:1rem;padding-bottom:1rem;border-bottom:1px solid var(--border)">
      <div style="text-align:center"><div style="font-size:18px;font-weight:600;color:${getScoreColor(avgScore)}">${avgScore}%</div><div style="font-size:10px;color:var(--text-hint)">Balance</div></div>
      <div style="text-align:center"><div style="font-size:18px;font-weight:600;color:var(--text-main)">${totalKcal}</div><div style="font-size:10px;color:var(--text-hint)">kcal</div></div>
      <div style="text-align:center"><div style="font-size:18px;font-weight:600;color:var(--text-main)">${totalP}g</div><div style="font-size:10px;color:var(--text-hint)">proteínas</div></div>
      <div style="text-align:center"><div style="font-size:18px;font-weight:600;color:var(--text-main)">${totalC}g</div><div style="font-size:10px;color:var(--text-hint)">carbos</div></div>
    </div>`;

  document.getElementById('detail-content').innerHTML = summaryHtml + mealsHtml;
  document.getElementById('day-detail').style.display = 'block';
}

function closeDetail() { document.getElementById('day-detail').style.display='none'; }

function openMealModal(dayIdx, mealType) {
  pendingCell = { dayIdx, mealType };
  document.getElementById('modal-title').textContent = 'Agregar comida — ' + mealType;
  document.getElementById('recipe-search').value = '';
  document.getElementById('meal-modal').style.display = 'flex';
  searchRecipes('');
}
function closeModal() { document.getElementById('meal-modal').style.display='none'; pendingCell=null; }

function searchRecipes(q) {
  const results = RECIPES.filter(r =>
    !q || r.name.toLowerCase().includes(q.toLowerCase()) ||
    r.category.toLowerCase().includes(q.toLowerCase())
  ).slice(0,12);
  const html = results.map(r => {
    const sc = getScoreClass(r.score);
    return `<div class="recipe-result-item" onclick="selectRecipe('${r.id}')">
      <div>
        <div class="recipe-result-name">${r.emoji} ${r.name}</div>
        <div class="recipe-result-meta">${r.kcal} kcal · ${r.category}</div>
      </div>
      <span class="recipe-result-score ${sc}" style="font-size:11px;padding:2px 8px;border-radius:20px;font-weight:500">${r.score}%</span>
    </div>`;
  }).join('');
  document.getElementById('recipe-results').innerHTML = html || '<p style="font-size:13px;color:var(--text-hint);padding:.5rem">Sin resultados</p>';
}

function selectRecipe(recipeId) {
  if (!pendingCell) return;
  const user = DB.getCurrentUser();
  DB.setMeal(user.id, currentWeekKey, pendingCell.dayIdx, pendingCell.mealType, recipeId);
  closeModal();
  renderPlanGrid();
  showToast('Comida agregada al plan ');
  if (document.getElementById('day-detail').style.display !== 'none') {
    openDayDetail(pendingCell.dayIdx);
  }
}

function removeMeal(dayIdx, mealType) {
  const user = DB.getCurrentUser();
  DB.clearMeal(user.id, currentWeekKey, dayIdx, mealType);
  renderPlanGrid();
}

function clearWeek() {
  if (!confirm('¿Limpiar todas las comidas de esta semana?')) return;
  const user = DB.getCurrentUser();
  DB.clearWeekPlan(user.id, currentWeekKey);
  renderPlanGrid();
  document.getElementById('day-detail').style.display='none';
  showToast('Semana limpiada');
}

function generateShopping() {
  const user = DB.getCurrentUser();
  DB.generateShoppingFromPlan(user.id, currentWeekKey);
  showToast('Lista de compras generada');
  setTimeout(() => window.location.href='shopping.html', 1200);
}

function showToast(msg) {
  const t = document.createElement('div');
  t.className='toast'; t.textContent=msg;
  document.body.appendChild(t);
  setTimeout(()=>t.remove(), 3000);
}