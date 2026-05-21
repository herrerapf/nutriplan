/* ============================================
   NutriNing — shopping.js
   Lista de compras + exportar PDF
   ============================================ */

const CATEGORY_META = {
  'Proteínas':  { emoji: '🥩', color: '#FDE8D8', accent: '#D96B3A' },
  'Verduras':   { emoji: '🥦', color: '#E0F5E5', accent: '#3A9558' },
  'Frutas':     { emoji: '🍎', color: '#E8F5E0', accent: '#52B06E' },
  'Granos':     { emoji: '🌾', color: '#FBF3E0', accent: '#B07820' },
  'Lácteos':    { emoji: '🥛', color: '#E8F0FB', accent: '#4A7BC4' },
  'Legumbres':  { emoji: '🫘', color: '#F0EAD8', accent: '#7A6030' },
  'Despensa':   { emoji: '🫙', color: '#F3F3F3', accent: '#6A7D8E' },
  'Otro':       { emoji: '🛒', color: '#F5F0FA', accent: '#7A5DA8' },
};

document.addEventListener('DOMContentLoaded', () => {
  const user = DB.getCurrentUser();
  if (!user) return;
  renderShopping(user);
});

function renderShopping(user) {
  let list = DB.getShopping(user.id);

  // Si la lista está vacía, regenerar desde el plan de esta semana
  if (!list || list.length === 0) {
    const wk = DB.getWeekKey();
    list = DB.generateShoppingFromPlan(user.id, wk);
  }

  const layout = document.getElementById('shopping-layout');
  if (!layout) return;

  if (!list || list.length === 0) {
    layout.innerHTML = `
      <div class="shopping-empty">
        <div class="shopping-empty-icon">🛒</div>
        <h3>Lista vacía</h3>
        <p>Tu lista de compras se genera automáticamente cuando planificas comidas. Ve al <a href="plan.html" style="color:var(--green-600);font-weight:600">Plan semanal</a> y agrega comidas para esta semana.</p>
        <button class="btn-primary-sm" onclick="forceRegenerate()" style="margin-top:8px">
          🔄 Regenerar desde plan actual
        </button>
      </div>
    `;
    updateProgress(0, 0);
    return;
  }

  // Agrupar por categoría
  const groups = {};
  list.forEach(item => {
    const cat = item.category || 'Otro';
    if (!groups[cat]) groups[cat] = [];
    groups[cat].push(item);
  });

  // Barra de progreso
  const total = list.length;
  const checked = list.filter(i => i.checked).length;
  updateProgress(checked, total);

  // Renderizar categorías
  const html = Object.entries(groups).map(([cat, items]) => {
    const meta = CATEGORY_META[cat] || CATEGORY_META['Otro'];
    const checkedCount = items.filter(i => i.checked).length;
    return `
      <div class="shopping-category-card">
        <div class="shopping-cat-header">
          <div class="shopping-cat-title">
            <div class="shopping-cat-icon" style="background:${meta.color}">${meta.emoji}</div>
            ${cat}
          </div>
          <span class="shopping-cat-count">${checkedCount}/${items.length}</span>
        </div>
        <div class="shopping-items">
          ${items.map(item => {
            const isChecked = item.checked;
            return `
              <div class="shopping-item ${isChecked ? 'checked' : ''}" onclick="toggleItem('${item.name.replace(/'/g,"\\'")}')">
                <div class="si-checkbox">
                  <svg class="si-check-icon" width="11" height="11" viewBox="0 0 12 12" fill="none">
                    <path d="M2 6L5 9L10 3" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                  </svg>
                </div>
                <span class="si-name">${item.name}</span>
                <span class="si-qty">${item.qty}</span>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }).join('');

  layout.innerHTML = html;
}

function updateProgress(checked, total) {
  const el = document.getElementById('progress-bar');
  const elPct = document.getElementById('progress-pct');
  const elChecked = document.getElementById('progress-checked');
  const elTotal = document.getElementById('progress-total');
  if (!el) return;

  const pct = total > 0 ? Math.round((checked / total) * 100) : 0;
  el.style.width = pct + '%';
  if (elPct) elPct.textContent = pct + '%';
  if (elChecked) elChecked.textContent = checked;
  if (elTotal) elTotal.textContent = total;
}

function toggleItem(name) {
  const user = DB.getCurrentUser();
  if (!user) return;
  DB.toggleShoppingItem(user.id, name);
  renderShopping(user);
}

function clearChecked() {
  const user = DB.getCurrentUser();
  if (!user) return;
  DB.clearCheckedItems(user.id);
  renderShopping(user);
  showToast('✅ Ítems marcados eliminados');
}

function forceRegenerate() {
  const user = DB.getCurrentUser();
  if (!user) return;
  const wk = DB.getWeekKey();
  DB.generateShoppingFromPlan(user.id, wk);
  renderShopping(user);
  showToast('🛒 Lista regenerada desde tu plan');
}

/* ============================================
   EXPORTAR COMO PDF — usando window.print()
   con estilos @media print en dashboard.css
   ============================================ */
function exportPDF() {
  const user = DB.getCurrentUser();
  if (!user) return;
  const list = DB.getShopping(user.id);
  if (!list || list.length === 0) {
    showToast('⚠️ No hay ítems en la lista');
    return;
  }

  // Crear ventana de impresión con contenido formateado
  const groups = {};
  list.filter(i => !i.checked).forEach(item => {
    const cat = item.category || 'Otro';
    if (!groups[cat]) groups[cat] = [];
    groups[cat].push(item);
  });

  const dateStr = new Date().toLocaleDateString('es-CO', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
  });

  const printContent = `
    <!DOCTYPE html>
    <html lang="es">
    <head>
      <meta charset="UTF-8">
      <title>Lista de Compras — NutriNing</title>
      <style>
        @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body {
          font-family: 'Plus Jakarta Sans', sans-serif;
          color: #0F2D1C;
          background: #fff;
          padding: 32px;
          max-width: 700px;
          margin: 0 auto;
        }
        .header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          border-bottom: 2px solid #2D7A47;
          padding-bottom: 16px;
          margin-bottom: 24px;
        }
        .logo {
          display: flex;
          align-items: center;
          gap: 10px;
        }
        .logo-icon {
          width: 40px; height: 40px;
          background: #1F5C32;
          border-radius: 10px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 20px;
        }
        .logo-name { font-size: 20px; font-weight: 700; color: #1F5C32; }
        .header-meta { text-align: right; font-size: 12px; color: #5A7D62; }
        .header-meta strong { font-size: 14px; color: #0F2D1C; display: block; margin-bottom: 4px; }
        .category { margin-bottom: 20px; }
        .category-title {
          font-size: 13px; font-weight: 700;
          color: #1F5C32;
          text-transform: uppercase;
          letter-spacing: .8px;
          padding: 8px 0 8px 0;
          border-bottom: 1px solid #C5DECA;
          margin-bottom: 8px;
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .item {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 8px 4px;
          border-bottom: 1px solid #EAF3EC;
        }
        .item:last-child { border-bottom: none; }
        .item-check {
          width: 18px; height: 18px;
          border: 2px solid #B2E4BF;
          border-radius: 5px;
          flex-shrink: 0;
        }
        .item-name { flex: 1; font-size: 14px; font-weight: 500; }
        .item-qty { font-size: 12px; color: #5A7D62; font-weight: 500; }
        .footer {
          margin-top: 32px;
          padding-top: 16px;
          border-top: 1px solid #C5DECA;
          font-size: 11px;
          color: #9AB8A0;
          text-align: center;
        }
        .stats-bar {
          background: #F0FAF3;
          border-radius: 8px;
          padding: 12px 16px;
          margin-bottom: 24px;
          font-size: 13px;
          color: #2D5A3A;
          display: flex;
          gap: 24px;
        }
        .stat strong { font-weight: 700; font-size: 18px; color: #1F5C32; display: block; }
      </style>
    </head>
    <body>
      <div class="header">
        <div class="logo">
          <div class="logo-icon">🌿</div>
          <span class="logo-name">NutriNing</span>
        </div>
        <div class="header-meta">
          <strong>Lista de Compras</strong>
          ${dateStr}
        </div>
      </div>

      <div class="stats-bar">
        <div class="stat"><strong>${Object.values(groups).flat().length}</strong> ítems pendientes</div>
        <div class="stat"><strong>${Object.keys(groups).length}</strong> categorías</div>
        <div class="stat"><strong>${user.name} ${user.lastname}</strong>Plan semanal</div>
      </div>

      ${Object.entries(groups).map(([cat, items]) => {
        const emojis = {
          'Proteínas':'🥩','Verduras':'🥦','Frutas':'🍎','Granos':'🌾',
          'Lácteos':'🥛','Legumbres':'🫘','Despensa':'🫙','Otro':'🛒'
        };
        return `
          <div class="category">
            <div class="category-title">${emojis[cat] || '🛒'} ${cat}</div>
            ${items.map(item => `
              <div class="item">
                <div class="item-check"></div>
                <span class="item-name">${item.name}</span>
                <span class="item-qty">${item.qty}</span>
              </div>
            `).join('')}
          </div>
        `;
      }).join('')}

      <div class="footer">Generado por NutriNing · ${dateStr}</div>
    </body>
    </html>
  `;

  const printWindow = window.open('', '_blank', 'width=800,height=700');
  printWindow.document.write(printContent);
  printWindow.document.close();
  printWindow.onload = () => {
    printWindow.print();
    // printWindow.close();
  };
}

/* ---- Toast helper ---- */
function showToast(msg) {
  let container = document.querySelector('.toast-container');
  if (!container) {
    container = document.createElement('div');
    container.className = 'toast-container';
    document.body.appendChild(container);
  }
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = msg;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transition = 'opacity .3s';
    setTimeout(() => toast.remove(), 300);
  }, 2800);
}
