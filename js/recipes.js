/* ============================================
   NutriPlan — recipes.js
   ============================================ */
let filteredRecipes = [...RECIPES];

document.addEventListener('DOMContentLoaded', () => { renderRecipes(RECIPES); });

function filterRecipes() {
  const cat   = document.getElementById('filter-category').value;
  const score = document.getElementById('filter-score').value;
  filteredRecipes = RECIPES.filter(r => {
    if (cat && r.category !== cat) return false;
    if (score === 'green' && r.score < 80) return false;
    if (score === 'amber' && (r.score < 50 || r.score >= 80)) return false;
    return true;
  });
  renderRecipes(filteredRecipes);
}

function renderRecipes(list) {
  const html = list.map(r => {
    const sc = getScoreClass(r.score);
    return `<div class="recipe-card" onclick="openRecipeModal('${r.id}')">
      <div class="recipe-card-header" style="background:var(--green-50)">${r.emoji}</div>
      <div class="recipe-card-body">
        <div class="recipe-card-name">${r.name}</div>
        <div style="font-size:11px;color:var(--text-hint);margin-top:2px;text-transform:capitalize">${r.category}</div>
        <div class="recipe-card-meta">
          <span class="recipe-card-kcal">${r.kcal} kcal</span>
          <span class="score-badge ${sc}" style="font-size:10px;padding:2px 8px;border-radius:20px;font-weight:500">${r.score}% · ${getScoreLabel(r.score)}</span>
        </div>
      </div>
    </div>`;
  }).join('');
  const el = document.getElementById('recipes-grid');
  if (el) el.innerHTML = html || '<p style="color:var(--text-hint);font-size:14px">Sin resultados.</p>';
}

function openRecipeModal(id) {
  const r = RECIPES.find(x => x.id===id);
  if (!r) return;
  document.getElementById('recipe-modal-title').textContent = r.emoji + ' ' + r.name;
  const sc = getScoreClass(r.score);
  const macroHtml = `
    <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:1.25rem">
      ${[['Calorías',r.kcal,'kcal'],['Proteínas',r.protein,'g'],['Carbos',r.carbs,'g'],['Grasas',r.fat,'g']].map(([l,v,u])=>`
        <div style="background:var(--green-50);border-radius:10px;padding:10px;text-align:center">
          <div style="font-size:16px;font-weight:600;color:var(--green-800)">${v}</div>
          <div style="font-size:10px;color:var(--text-hint)">${l} ${u}</div>
        </div>`).join('')}
    </div>`;
  const ingrHtml = `
    <h4 style="font-size:13px;font-weight:500;color:var(--text-main);margin-bottom:10px">Ingredientes</h4>
    <ul style="list-style:none;margin-bottom:1.25rem">
      ${r.ingredients.map(i=>`<li style="display:flex;justify-content:space-between;padding:5px 0;border-bottom:1px solid var(--border-light);font-size:13px"><span>${i.name}</span><span style="color:var(--text-hint)">${i.qty} ${i.unit}</span></li>`).join('')}
    </ul>`;
  const stepsHtml = `
    <h4 style="font-size:13px;font-weight:500;color:var(--text-main);margin-bottom:10px">Preparación</h4>
    <ol style="padding-left:1.25rem">
      ${r.steps.map(s=>`<li style="font-size:13px;color:var(--text-mid);margin-bottom:8px;line-height:1.5">${s}</li>`).join('')}
    </ol>`;
  const badge = `<span class="score-badge ${sc}" style="font-size:11px;padding:3px 10px;border-radius:20px;font-weight:500;display:inline-block;margin-bottom:1rem">${r.score}% · ${getScoreLabel(r.score)}</span>`;
  document.getElementById('recipe-modal-body').innerHTML = badge + macroHtml + ingrHtml + stepsHtml;
  document.getElementById('recipe-modal').style.display='flex';
}

function closeRecipeModal() { document.getElementById('recipe-modal').style.display='none'; }
document.addEventListener('click', e => { if(e.target.id==='recipe-modal') closeRecipeModal(); });


/* ============================================
   NutriPlan — shopping.js
   ============================================ */
if (document.getElementById('shopping-layout')) {
  document.addEventListener('DOMContentLoaded', renderShoppingPage);
}

function renderShoppingPage() {
  const user = DB.getCurrentUser();
  const list = DB.getShopping(user.id);

  if (!list.length) {
    document.getElementById('shopping-layout').innerHTML = `
      <div style="grid-column:1/-1;text-align:center;padding:3rem;color:var(--text-soft)">
        <p style="font-size:15px;margin-bottom:.5rem">La lista está vacía.</p>
        <p style="font-size:13px">Ve al <a href="plan.html" style="color:var(--green-500)">plan semanal</a> y genera tu lista de compras.</p>
      </div>`;
    return;
  }

  const categories = {};
  list.forEach(item => {
    const cat = item.category || 'Otros';
    if (!categories[cat]) categories[cat] = [];
    categories[cat].push(item);
  });

  const catIcons = {
    'Proteínas':'🥩','Verduras':'🥦','Frutas':'🍎','Granos':'🌾',
    'Lácteos':'🥛','Legumbres':'🫘','Despensa':'🧂','Otros':'🛒'
  };

  const html = Object.entries(categories).map(([cat, items]) => `
    <div class="shop-category-card">
      <div class="shop-cat-title">
        <span class="shop-cat-icon">${catIcons[cat]||'📦'}</span>${cat}
        <span style="margin-left:auto;font-size:11px;color:var(--text-hint)">${items.filter(i=>!i.checked).length}/${items.length}</span>
      </div>
      ${items.map(item => `
        <label class="shop-check-item${item.checked?' checked':''}">
          <input type="checkbox" ${item.checked?'checked':''} onchange="toggleItem('${item.name}')">
          <span>${item.name}</span>
          <span class="shop-item-qty">${item.qty}</span>
        </label>`).join('')}
    </div>`).join('');

  document.getElementById('shopping-layout').innerHTML = html;
}

function toggleItem(name) {
  const user = DB.getCurrentUser();
  DB.toggleShoppingItem(user.id, name);
  renderShoppingPage();
}

function clearChecked() {
  const user = DB.getCurrentUser();
  DB.clearCheckedItems(user.id);
  renderShoppingPage();
}

function printList() { window.print(); }


/* ============================================
   NutriPlan — history.js
   ============================================ */
if (document.getElementById('history-content')) {
  document.addEventListener('DOMContentLoaded', renderHistoryPage);
}

function renderHistoryPage() {
  const user = DB.getCurrentUser();
  const plans = DB.getPlans(user.id);
  const weekKeys = Object.keys(plans).sort().reverse();

  if (!weekKeys.length) {
    document.getElementById('history-content').innerHTML = `
      <div style="text-align:center;padding:3rem;color:var(--text-soft)">
        <p>No hay historial aún.</p>
        <p style="font-size:13px;margin-top:4px"><a href="plan.html" style="color:var(--green-500)">Comienza planificando tu semana →</a></p>
      </div>`;
    return;
  }

  const html = weekKeys.map(wk => {
    const plan = plans[wk];
    let totalKcal=0, scores=[], totalMeals=0;
    for (let d=0; d<7; d++) {
      for (const mt of ['desayuno','almuerzo','cena']) {
        const rid = plan[d]?.[mt];
        if (!rid) continue;
        const r = RECIPES.find(x=>x.id===rid);
        if (!r) continue;
        totalKcal += r.kcal; scores.push(r.score); totalMeals++;
      }
    }
    const avgScore = scores.length ? Math.round(scores.reduce((a,b)=>a+b,0)/scores.length) : 0;
    const avgKcal  = totalMeals ? Math.round(totalKcal/totalMeals) : 0;
    const sc = getScoreClass(avgScore);
    const label = DB.formatWeekLabel(wk);

    const macros = { protein:0, carbs:0, fat:0 };
    for (let d=0; d<7; d++) {
      for (const mt of ['desayuno','almuerzo','cena']) {
        const rid=plan[d]?.[mt]; if(!rid) continue;
        const r=RECIPES.find(x=>x.id===rid); if(!r) continue;
        macros.protein+=r.protein; macros.carbs+=r.carbs; macros.fat+=r.fat;
      }
    }
    const div = totalMeals||1;

    return `<div class="history-week-card">
      <div class="history-week-header">
        <div>
          <div class="history-week-title">${label}</div>
          <div style="font-size:12px;color:var(--text-hint);margin-top:2px">${totalMeals} comidas · ${avgKcal} kcal promedio</div>
        </div>
        <span class="history-score-badge ${sc}" style="font-size:12px;padding:4px 12px;border-radius:20px;font-weight:500">${avgScore}%</span>
      </div>
      <div class="history-bars">
        ${[['Proteínas',Math.round(macros.protein/div),user.proteinGoal],
           ['Carbohidratos',Math.round(macros.carbs/div),user.carbGoal],
           ['Grasas',Math.round(macros.fat/div),user.fatGoal]].map(([l,v,g])=>{
          const pct=Math.min(100,Math.round(v/g*100));
          const col=getScoreColor(pct>=80?85:pct>=50?65:40);
          return `<div class="macro-row">
            <div class="macro-label">${l}</div>
            <div class="bar-bg"><div class="bar" style="width:${pct}%;background:${col}"></div></div>
            <div class="macro-val">${v}g</div>
          </div>`;
        }).join('')}
      </div>
    </div>`;
  }).join('');

  document.getElementById('history-content').innerHTML = html;
}