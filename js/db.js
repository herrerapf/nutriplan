/* ============================================
   NutriPlan — db.js
   Base de datos en localStorage
   Esquema: users, plans, shopping, goals
   ============================================ */

const DB = {

  /* ---- Helpers ---- */
  _get(key) {
    try { return JSON.parse(localStorage.getItem('nutriplan_' + key)) || null; }
    catch { return null; }
  },
  _set(key, val) {
    localStorage.setItem('nutriplan_' + key, JSON.stringify(val));
  },

  /* ==============================
     USERS
     ============================== */
  getUsers() { return this._get('users') || []; },
  saveUsers(users) { this._set('users', users); },

  getUserById(id) {
    return this.getUsers().find(u => u.id === id) || null;
  },
  getUserByEmail(email) {
    return this.getUsers().find(u => u.email.toLowerCase() === email.toLowerCase()) || null;
  },
  createUser({ name, lastname, email, password, goal }) {
    const users = this.getUsers();
    if (users.find(u => u.email.toLowerCase() === email.toLowerCase())) {
      return { ok: false, error: 'Ya existe una cuenta con ese correo.' };
    }
    const user = {
      id: 'u_' + Date.now(),
      name,
      lastname,
      email,
      password, // En producción usar hashing (bcrypt/argon2)
      goal: goal || 'balance',
      createdAt: new Date().toISOString(),
      calorieGoal: 2000,
      proteinGoal: 120,
      carbGoal: 250,
      fatGoal: 65,
      fiberGoal: 30,
    };
    users.push(user);
    this.saveUsers(users);
    return { ok: true, user };
  },
  updateUser(id, data) {
    const users = this.getUsers();
    const idx = users.findIndex(u => u.id === id);
    if (idx === -1) return false;
    users[idx] = { ...users[idx], ...data };
    this.saveUsers(users);
    return users[idx];
  },

  /* ==============================
     SESSION
     ============================== */
  getSession() { return this._get('session'); },
  setSession(userId, remember = false) {
    const session = { userId, createdAt: new Date().toISOString(), remember };
    this._set('session', session);
  },
  clearSession() { localStorage.removeItem('nutriplan_session'); },
  getCurrentUser() {
    const session = this.getSession();
    if (!session) return null;
    return this.getUserById(session.userId);
  },

  /* ==============================
     MEAL PLANS
     Key: plans_{userId}
     Estructura: { [weekKey]: { [dayIdx]: { [mealType]: recipeId } } }
     weekKey = 'YYYY-WW' (año-semana ISO)
     ============================== */
  getPlans(userId) { return this._get('plans_' + userId) || {}; },
  savePlans(userId, plans) { this._set('plans_' + userId, plans); },

  getMealPlan(userId, weekKey) {
    const plans = this.getPlans(userId);
    return plans[weekKey] || this._emptyWeek();
  },
  _emptyWeek() {
    const week = {};
    for (let d = 0; d < 7; d++) {
      week[d] = { desayuno: null, almuerzo: null, cena: null, snack: null };
    }
    return week;
  },
  setMeal(userId, weekKey, dayIdx, mealType, recipeId) {
    const plans = this.getPlans(userId);
    if (!plans[weekKey]) plans[weekKey] = this._emptyWeek();
    plans[weekKey][dayIdx][mealType] = recipeId;
    this.savePlans(userId, plans);
  },
  clearMeal(userId, weekKey, dayIdx, mealType) {
    this.setMeal(userId, weekKey, dayIdx, mealType, null);
  },
  clearWeekPlan(userId, weekKey) {
    const plans = this.getPlans(userId);
    plans[weekKey] = this._emptyWeek();
    this.savePlans(userId, plans);
  },

  /* ==============================
     SHOPPING LIST
     Key: shopping_{userId}
     ============================== */
  getShopping(userId) { return this._get('shopping_' + userId) || []; },
  saveShopping(userId, list) { this._set('shopping_' + userId, list); },
  generateShoppingFromPlan(userId, weekKey) {
    const plan = this.getMealPlan(userId, weekKey);
    const ingredientMap = {};
    for (let d = 0; d < 7; d++) {
      for (const mealType of ['desayuno', 'almuerzo', 'cena', 'snack']) {
        const rid = plan[d][mealType];
        if (!rid) continue;
        const recipe = RECIPES.find(r => r.id === rid);
        if (!recipe) continue;
        recipe.ingredients.forEach(ing => {
          const key = ing.name.toLowerCase();
          if (ingredientMap[key]) {
            ingredientMap[key].qty = (parseFloat(ingredientMap[key].qty) + parseFloat(ing.qty)) + ' ' + ing.unit;
          } else {
            ingredientMap[key] = { name: ing.name, qty: ing.qty + ' ' + ing.unit, category: ing.category, checked: false };
          }
        });
      }
    }
    const list = Object.values(ingredientMap);
    this.saveShopping(userId, list);
    return list;
  },
  toggleShoppingItem(userId, name) {
    const list = this.getShopping(userId);
    const item = list.find(i => i.name.toLowerCase() === name.toLowerCase());
    if (item) item.checked = !item.checked;
    this.saveShopping(userId, list);
  },
  clearCheckedItems(userId) {
    const list = this.getShopping(userId).filter(i => !i.checked);
    this.saveShopping(userId, list);
  },

  /* ==============================
     WEEK KEY HELPERS
     ============================== */
  getWeekKey(date = new Date()) {
    const d = new Date(date);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7));
    const week1 = new Date(d.getFullYear(), 0, 4);
    const weekNum = 1 + Math.round(((d - week1) / 86400000 - 3 + ((week1.getDay() + 6) % 7)) / 7);
    return d.getFullYear() + '-W' + String(weekNum).padStart(2, '0');
  },
  getWeekDates(weekKey) {
    const [year, week] = weekKey.split('-W').map(Number);
    const jan4 = new Date(year, 0, 4);
    const startOfWeek1 = new Date(jan4);
    startOfWeek1.setDate(jan4.getDate() - ((jan4.getDay() + 6) % 7));
    const monday = new Date(startOfWeek1);
    monday.setDate(startOfWeek1.getDate() + (week - 1) * 7);
    const days = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      days.push(d);
    }
    return days;
  },
  offsetWeekKey(weekKey, offset) {
    const dates = this.getWeekDates(weekKey);
    const newDate = new Date(dates[0]);
    newDate.setDate(newDate.getDate() + offset * 7);
    return this.getWeekKey(newDate);
  },
  formatWeekLabel(weekKey) {
    const days = this.getWeekDates(weekKey);
    const fmt = d => d.toLocaleDateString('es-CO', { day: 'numeric', month: 'short' });
    return fmt(days[0]) + ' – ' + fmt(days[6]) + ' ' + days[0].getFullYear();
  },

  /* ==============================
     SEED demo user
     ============================== */
  seedDemo() {
    if (this.getUserByEmail('demo@nutriplan.app')) return;
    this.createUser({
      name: 'Demo',
      lastname: 'Usuario',
      email: 'demo@nutriplan.app',
      password: 'demo1234',
      goal: 'balance'
    });
    const user = this.getUserByEmail('demo@nutriplan.app');
    const wk = this.getWeekKey();
    const meals = [
      [0, 'desayuno', 'r1'], [0, 'almuerzo', 'r6'], [0, 'cena', 'r11'],
      [1, 'desayuno', 'r2'], [1, 'almuerzo', 'r7'], [1, 'cena', 'r12'],
      [2, 'desayuno', 'r3'], [2, 'almuerzo', 'r8'], [2, 'cena', 'r13'],
      [3, 'desayuno', 'r4'], [3, 'almuerzo', 'r9'], [3, 'cena', 'r14'],
      [4, 'desayuno', 'r5'], [4, 'almuerzo', 'r10'],[4, 'cena', 'r15'],
      [5, 'desayuno', 'r1'], [5, 'almuerzo', 'r6'],
      [6, 'desayuno', 'r2'],
    ];
    meals.forEach(([d, mt, rid]) => this.setMeal(user.id, wk, d, mt, rid));
    this.generateShoppingFromPlan(user.id, wk);
  }
};

/* ==============================
   RECETAS — Banco de datos
   ============================== */
const RECIPES = [
  { id:'r1',  name:'Avena con frutas y miel',       category:'desayuno', kcal:380, protein:12, carbs:68, fat:8,  fiber:7,  score:92, emoji:'🥣',
    ingredients:[{name:'Avena en hojuelas',qty:80,unit:'g',category:'Granos'},{name:'Banano',qty:1,unit:'und',category:'Frutas'},{name:'Fresa',qty:100,unit:'g',category:'Frutas'},{name:'Miel',qty:15,unit:'ml',category:'Despensa'},{name:'Leche',qty:200,unit:'ml',category:'Lácteos'}],
    steps:['Calentar la leche sin hervir.','Agregar la avena y cocinar 5 min a fuego medio.','Servir con las frutas picadas y la miel.'] },
  { id:'r2',  name:'Huevos revueltos con espinaca',  category:'desayuno', kcal:320, protein:22, carbs:8,  fat:20, fiber:2,  score:88, emoji:'🍳',
    ingredients:[{name:'Huevos',qty:3,unit:'und',category:'Proteínas'},{name:'Espinaca',qty:60,unit:'g',category:'Verduras'},{name:'Aceite de oliva',qty:10,unit:'ml',category:'Despensa'},{name:'Sal y pimienta',qty:1,unit:'pizca',category:'Despensa'}],
    steps:['Saltear la espinaca en aceite 2 min.','Batir los huevos y verter sobre la espinaca.','Revolver a fuego bajo hasta cuajar. Salpimentar.'] },
  { id:'r3',  name:'Pan integral con aguacate',      category:'desayuno', kcal:410, protein:10, carbs:52, fat:18, fiber:9,  score:78, emoji:'🥑',
    ingredients:[{name:'Pan integral',qty:2,unit:'tajadas',category:'Granos'},{name:'Aguacate',qty:1,unit:'und',category:'Frutas'},{name:'Limón',qty:0.5,unit:'und',category:'Frutas'},{name:'Sal',qty:1,unit:'pizca',category:'Despensa'}],
    steps:['Tostar el pan.','Aplastar el aguacate con limón y sal.','Untar sobre el pan y servir.'] },
  { id:'r4',  name:'Yogur griego con granola',       category:'desayuno', kcal:290, protein:18, carbs:38, fat:7,  fiber:3,  score:85, emoji:'🧁',
    ingredients:[{name:'Yogur griego',qty:200,unit:'g',category:'Lácteos'},{name:'Granola',qty:40,unit:'g',category:'Granos'},{name:'Arándanos',qty:50,unit:'g',category:'Frutas'},{name:'Miel',qty:10,unit:'ml',category:'Despensa'}],
    steps:['Servir el yogur en un bowl.','Agregar granola y arándanos.','Rociar con miel.'] },
  { id:'r5',  name:'Smoothie verde proteico',        category:'desayuno', kcal:210, protein:15, carbs:28, fat:4,  fiber:5,  score:90, emoji:'🥤',
    ingredients:[{name:'Espinaca',qty:80,unit:'g',category:'Verduras'},{name:'Banano',qty:1,unit:'und',category:'Frutas'},{name:'Proteína en polvo',qty:30,unit:'g',category:'Proteínas'},{name:'Leche de almendras',qty:250,unit:'ml',category:'Lácteos'}],
    steps:['Licuar todos los ingredientes.','Servir frío de inmediato.'] },
  { id:'r6',  name:'Arroz + pollo a la plancha + ensalada', category:'almuerzo', kcal:620, protein:48, carbs:72, fat:14, fiber:6, score:87, emoji:'🍗',
    ingredients:[{name:'Pechuga de pollo',qty:200,unit:'g',category:'Proteínas'},{name:'Arroz blanco',qty:120,unit:'g',category:'Granos'},{name:'Lechuga',qty:60,unit:'g',category:'Verduras'},{name:'Tomate',qty:1,unit:'und',category:'Verduras'},{name:'Aceite de oliva',qty:15,unit:'ml',category:'Despensa'}],
    steps:['Cocinar el arroz.','Sazonar el pollo y asar a la plancha 7 min por lado.','Mezclar la ensalada con aceite y servir.'] },
  { id:'r7',  name:'Sopa de lentejas con verduras',  category:'almuerzo', kcal:480, protein:24, carbs:68, fat:8,  fiber:14, score:91, emoji:'🍲',
    ingredients:[{name:'Lentejas',qty:200,unit:'g',category:'Legumbres'},{name:'Zanahoria',qty:1,unit:'und',category:'Verduras'},{name:'Cebolla',qty:1,unit:'und',category:'Verduras'},{name:'Ajo',qty:2,unit:'dientes',category:'Verduras'},{name:'Tomate',qty:1,unit:'und',category:'Verduras'}],
    steps:['Sofreír cebolla, ajo y tomate 5 min.','Agregar lentejas y zanahoria. Cubrir con agua.','Cocinar 30 min a fuego medio-bajo. Salpimentar.'] },
  { id:'r8',  name:'Pasta integral con atún y tomate',category:'almuerzo', kcal:540, protein:32, carbs:72, fat:12, fiber:8, score:83, emoji:'🍝',
    ingredients:[{name:'Pasta integral',qty:120,unit:'g',category:'Granos'},{name:'Atún en lata',qty:160,unit:'g',category:'Proteínas'},{name:'Tomate cherry',qty:100,unit:'g',category:'Verduras'},{name:'Ajo',qty:2,unit:'dientes',category:'Verduras'},{name:'Aceite de oliva',qty:15,unit:'ml',category:'Despensa'}],
    steps:['Cocinar la pasta al dente.','Saltear ajo y tomate cherry 3 min.','Agregar atún escurrido y pasta. Mezclar.'] },
  { id:'r9',  name:'Salmón al horno con brócoli',    category:'almuerzo', kcal:520, protein:46, carbs:18, fat:28, fiber:5, score:94, emoji:'🐟',
    ingredients:[{name:'Filete de salmón',qty:200,unit:'g',category:'Proteínas'},{name:'Brócoli',qty:200,unit:'g',category:'Verduras'},{name:'Limón',qty:1,unit:'und',category:'Frutas'},{name:'Aceite de oliva',qty:15,unit:'ml',category:'Despensa'},{name:'Ajo en polvo',qty:1,unit:'tsp',category:'Despensa'}],
    steps:['Precalentar horno a 200°C.','Marinar salmón con limón, ajo y aceite.','Hornear salmón y brócoli 18 min.'] },
  { id:'r10', name:'Bowl de quinoa con pollo y mango', category:'almuerzo', kcal:560, protein:40, carbs:65, fat:16, fiber:7, score:89, emoji:'🥗',
    ingredients:[{name:'Quinoa',qty:100,unit:'g',category:'Granos'},{name:'Pechuga de pollo',qty:180,unit:'g',category:'Proteínas'},{name:'Mango',qty:100,unit:'g',category:'Frutas'},{name:'Espinaca',qty:60,unit:'g',category:'Verduras'},{name:'Limón',qty:1,unit:'und',category:'Frutas'}],
    steps:['Cocinar la quinoa según indicaciones.','Asar el pollo y picar en tiras.','Armar el bowl con todos los ingredientes.'] },
  { id:'r11', name:'Ensalada de salmón y aguacate',   category:'cena', kcal:420, protein:32, carbs:14, fat:28, fiber:6, score:93, emoji:'🥗',
    ingredients:[{name:'Salmón cocido',qty:150,unit:'g',category:'Proteínas'},{name:'Aguacate',qty:1,unit:'und',category:'Frutas'},{name:'Lechuga mixta',qty:80,unit:'g',category:'Verduras'},{name:'Pepino',qty:1,unit:'und',category:'Verduras'},{name:'Limón',qty:1,unit:'und',category:'Frutas'}],
    steps:['Picar todos los ingredientes.','Mezclar con limón y una pizca de sal.','Servir inmediatamente.'] },
  { id:'r12', name:'Crema de verduras',               category:'cena', kcal:280, protein:8,  carbs:42, fat:10, fiber:8, score:89, emoji:'🍵',
    ingredients:[{name:'Calabaza',qty:300,unit:'g',category:'Verduras'},{name:'Zanahoria',qty:2,unit:'und',category:'Verduras'},{name:'Cebolla',qty:1,unit:'und',category:'Verduras'},{name:'Caldo de verduras',qty:500,unit:'ml',category:'Despensa'},{name:'Crema de leche',qty:50,unit:'ml',category:'Lácteos'}],
    steps:['Cocinar las verduras en el caldo 20 min.','Licuar hasta obtener crema.','Agregar la crema y calentar 5 min más.'] },
  { id:'r13', name:'Tortilla de espinaca y queso',    category:'cena', kcal:310, protein:22, carbs:10, fat:22, fiber:3, score:86, emoji:'🫕',
    ingredients:[{name:'Huevos',qty:3,unit:'und',category:'Proteínas'},{name:'Espinaca',qty:80,unit:'g',category:'Verduras'},{name:'Queso fresco',qty:60,unit:'g',category:'Lácteos'},{name:'Aceite de oliva',qty:10,unit:'ml',category:'Despensa'}],
    steps:['Saltear espinaca 2 min.','Batir huevos y mezclar con espinaca y queso.','Cocinar en sartén tapada 5 min a fuego bajo.'] },
  { id:'r14', name:'Pollo al horno con papas',        category:'cena', kcal:390, protein:38, carbs:32, fat:12, fiber:3, score:82, emoji:'🍗',
    ingredients:[{name:'Pechuga de pollo',qty:200,unit:'g',category:'Proteínas'},{name:'Papa criolla',qty:200,unit:'g',category:'Verduras'},{name:'Romero',qty:1,unit:'rama',category:'Despensa'},{name:'Aceite de oliva',qty:15,unit:'ml',category:'Despensa'}],
    steps:['Marinar el pollo con aceite, romero y sal.','Cortar papas en cubos.','Hornear a 190°C por 30 min.'] },
  { id:'r15', name:'Filete de tilapia con arroz integral', category:'cena', kcal:440, protein:42, carbs:50, fat:10, fiber:4, score:88, emoji:'🐠',
    ingredients:[{name:'Filete de tilapia',qty:200,unit:'g',category:'Proteínas'},{name:'Arroz integral',qty:100,unit:'g',category:'Granos'},{name:'Limón',qty:1,unit:'und',category:'Frutas'},{name:'Cilantro',qty:10,unit:'g',category:'Verduras'},{name:'Aceite',qty:10,unit:'ml',category:'Despensa'}],
    steps:['Cocinar arroz integral 30 min.','Marinar tilapia con limón y cilantro.','Sellar en sartén 4 min por lado.'] },
];

/* Calcular score nutricional de una comida */
function getNutriScore(recipe) {
  return recipe.score || 0;
}

/* Obtener clase semáforo */
function getScoreClass(score) {
  if (score >= 80) return 'chip-g';
  if (score >= 50) return 'chip-a';
  return 'chip-r';
}

function getScoreLabel(score) {
  if (score >= 80) return 'Óptimo';
  if (score >= 50) return 'Mejorable';
  return 'Desequilibrado';
}

function getScoreColor(score) {
  if (score >= 80) return '#3A9558';
  if (score >= 50) return '#C48A2A';
  return '#B85050';
}

/* Inicializar demo al cargar */
DB.seedDemo();