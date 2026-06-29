import {
  RecipeCard,
  CategoryCard,
  ProductCard,
  FoodLogItem,
  Notification,
  EmptyState,
  LoadingSpinner,
} from "./ui/components.js";

// all API
class DataService {
  static API = "https://nutriplan-api.vercel.app/api";
  static USDA_KEY = "nutriplan_usda_api_key";

  static async fetchGet(url) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (e) {
      console.error("[DataService] GET failed:", e);
      return null;
    }
  }

  static async fetchPost(url, body, headers = {}) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (e) {
      console.error("[DataService] POST failed:", e);
      return null;
    }
  }

  static parseMeal(raw) {
    if (!raw) return null;

    const instructions = Array.isArray(raw.instructions)
      ? raw.instructions.join("\n")
      : raw.instructions || "";

    const tags = Array.isArray(raw.tags) ? raw.tags.join(",") : raw.tags || "";

    const ingFields = {};
    const ings = raw.ingredients || [];
    for (let i = 0; i < ings.length && i < 20; i++) {
      ingFields[`strIngredient${i + 1}`] = ings[i].ingredient || "";
      ingFields[`strMeasure${i + 1}`] = ings[i].measure || "";
    }

    return {
      idMeal: String(raw.id ?? raw.idMeal ?? raw.meal_id ?? ""),
      strMeal: raw.name ?? raw.strMeal ?? "",
      strMealThumb: raw.thumbnail ?? raw.strMealThumb ?? "",
      strCategory: raw.category || "",
      strArea: raw.area || "",
      strInstructions: instructions,
      strTags: tags,
      strYoutube: raw.youtube || "",
      strSource: raw.source || "",
      ...ingFields,
    };
  }

  static parseMealList(arr) {
    return (arr || []).map((m) => DataService.parseMeal(m)).filter(Boolean);
  }

  static parseCategory(raw) {
    if (typeof raw === "string") return { strCategory: raw };
    return { strCategory: raw.name || raw.category || raw.strCategory || "" };
  }

  static parseArea(raw) {
    if (typeof raw === "string") return { strArea: raw };
    return { strArea: raw.name || raw.area || raw.strArea || "" };
  }

  static parseProduct(raw) {
    if (!raw) return null;
    const n = raw.nutrients || {};
    return {
      code: raw.barcode || "",
      product_name: raw.name || "",
      nutrition_grades: (raw.nutritionGrade || "").toLowerCase(),
      nutriments: {
        "energy-kcal_100g": n.calories || 0,
        proteins_100g: n.protein || 0,
        carbohydrates_100g: n.carbs || 0,
        fat_100g: n.fat || 0,
      },
      brands: raw.brands || "",
      quantity: raw.quantity || "",
      image_front_small_url: raw.image || raw.image_front_small_url || "",
      image_url: raw.image || raw.image_url || "",
      nova_group: raw.novaGroup || raw.nova_group || "",
    };
  }

  static parseProductList(arr) {
    return (arr || []).map((p) => DataService.parseProduct(p)).filter(Boolean);
  }

  // meals
  static async searchMeals(q) {
    if (!q || !q.trim()) return [];
    const data = await DataService.fetchGet(
      `${DataService.API}/meals/search?q=${encodeURIComponent(q)}`
    );
    return DataService.parseMealList(data?.results ?? data?.meals);
  }

  static async getMealsByCategory(cat) {
    const data = await DataService.fetchGet(
      `${DataService.API}/meals/filter?category=${encodeURIComponent(cat)}`
    );
    return DataService.parseMealList(data?.results ?? data?.meals);
  }

  static async getMealsByArea(area) {
    const data = await DataService.fetchGet(
      `${DataService.API}/meals/filter?area=${encodeURIComponent(area)}`
    );
    return DataService.parseMealList(data?.results ?? data?.meals);
  }

  static async getMealsByIngredient(ing) {
    const data = await DataService.fetchGet(
      `${DataService.API}/meals/filter?ingredient=${encodeURIComponent(ing)}`
    );
    return DataService.parseMealList(data?.results ?? data?.meals);
  }

  static async getMealById(id) {
    const data = await DataService.fetchGet(
      `${DataService.API}/meals/${encodeURIComponent(id)}`
    );
    const raw = data?.result ?? data?.meal ?? data?.meals?.[0] ?? null;
    return DataService.parseMeal(raw);
  }

  static async getCategories() {
    const data = await DataService.fetchGet(
      `${DataService.API}/meals/categories`
    );
    return (data?.categories ?? data?.results ?? []).map(
      DataService.parseCategory
    );
  }

  static async getAreas() {
    const data = await DataService.fetchGet(`${DataService.API}/meals/areas`);
    return (data?.areas ?? data?.results ?? []).map(DataService.parseArea);
  }

  // products
  static async searchProducts(name) {
    const data = await DataService.fetchGet(
      `${DataService.API}/products/search?q=${encodeURIComponent(name)}`
    );
    return DataService.parseProductList(data?.results);
  }

  static async getProductsByCategory(tag) {
    const data = await DataService.fetchGet(
      `${DataService.API}/products/category/${encodeURIComponent(tag)}`
    );
    return DataService.parseProductList(data?.results);
  }

  static async getProductByBarcode(barcode) {
    const data = await DataService.fetchGet(
      `${DataService.API}/products/barcode/${encodeURIComponent(barcode)}`
    );
    const p = DataService.parseProduct(data?.result);
    return p ? [p] : [];
  }

  // USDA key

  static getUsdaKey() {
    try {
      return localStorage.getItem(DataService.USDA_KEY) || "";
    } catch {
      return "";
    }
  }

  static saveUsdaKey(key) {
    try {
      localStorage.setItem(DataService.USDA_KEY, (key || "").trim());
    } catch {}
  }

  // nutrition analysis
  static async analyzeNutrition(mealName, lines, servings = 1) {
    const key = DataService.getUsdaKey();
    if (!key) return null;
    const data = await DataService.fetchPost(
      `${DataService.API}/nutrition/analyze`,
      { recipeName: mealName, ingredients: lines, servings },
      { "x-api-key": key }
    );
    return data?.data || data?.result || data || null;
  }
}

// food log stored in localStorage
class LogStore {
  static KEY = "nutriplan_foodlog";
  static GOALS = { calories: 2000, protein: 50, carbs: 250, fat: 65 };

  static loadAll() {
    try {
      return JSON.parse(localStorage.getItem(LogStore.KEY) || "[]");
    } catch {
      return [];
    }
  }

  static writeAll(entries) {
    try {
      localStorage.setItem(LogStore.KEY, JSON.stringify(entries));
    } catch (e) {
      console.error("LogStore save failed:", e);
    }
  }

  static addEntry(entry) {
    const all = LogStore.loadAll();
    all.push({
      ...entry,
      logId: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      loggedAt: new Date().toISOString(),
    });
    LogStore.writeAll(all);
  }

  static deleteEntry(logId) {
    LogStore.writeAll(LogStore.loadAll().filter((e) => e.logId !== logId));
  }

  static clearAll() {
    LogStore.writeAll([]);
  }

  static getTodayTotals() {
    const todayStr = new Date().toDateString();
    const totals = { calories: 0, protein: 0, carbs: 0, fat: 0 };
    for (const entry of LogStore.loadAll()) {
      if (new Date(entry.loggedAt).toDateString() !== todayStr) continue;
      totals.calories += Number(entry.calories) || 0;
      totals.protein += Number(entry.protein) || 0;
      totals.carbs += Number(entry.carbs) || 0;
      totals.fat += Number(entry.fat) || 0;
    }
    return totals;
  }
}

//  router
class PageRouter {
  static SECTIONS = [
    "search-filters-section",
    "meal-categories-section",
    "all-recipes-section",
    "meal-details",
    "products-section",
    "foodlog-section",
  ];

  constructor() {
    this.routeMap = {};
    window.addEventListener("hashchange", () => this.dispatch());
  }

  on(pattern, fn) {
    this.routeMap[pattern] = fn;
    return this;
  }

  start() {
    this.dispatch();
  }

  dispatch() {
    const hash = window.location.hash || "#home";
    this.updateNav(hash);

    if (this.routeMap[hash]) {
      this.routeMap[hash]();
      return;
    }

    for (const pattern in this.routeMap) {
      if (!pattern.includes(":")) continue;
      const rx = pattern.replace(/(:[\w]+)/g, "([^/]+)");
      const m = hash.match(new RegExp(`^${rx}$`));
      if (m) {
        this.routeMap[pattern](...m.slice(1));
        return;
      }
    }

    if (this.routeMap["#home"]) this.routeMap["#home"]();
  }

  static show(...ids) {
    PageRouter.SECTIONS.forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.style.display = ids.includes(id) ? "" : "none";
    });
  }

  updateNav(hash) {
    const links = document.querySelectorAll("#sidebar .nav-link");
    links.forEach((l) => {
      l.classList.remove("bg-emerald-50", "text-emerald-700");
      l.classList.add("text-gray-600");
    });

    let idx = 0;
    if (hash.startsWith("#products")) idx = 1;
    if (hash.startsWith("#foodlog")) idx = 2;

    const active = links[idx];
    if (active) {
      active.classList.add("bg-emerald-50", "text-emerald-700");
      active.classList.remove("text-gray-600");
    }
  }
}

class App {
  static CATEGORY_TAGS = {
    beverages: "beverages",
    snacks: "snacks",
    dairy: "dairies",
    fruits: "fruits",
    vegetables: "vegetables",
    breads: "breads",
    meats: "meats",
    frozen_foods: "frozen-foods",
    sauces: "sauces",
  };

  static CATEGORIES = [
    "Beef",
    "Chicken",
    "Dessert",
    "Lamb",
    "Miscellaneous",
    "Pasta",
    "Pork",
    "Seafood",
    "Side",
    "Starter",
    "Vegan",
    "Vegetarian",
  ];

  static AREAS = [
    "Afghan",
    "Albanian",
    "Algerian",
    "Andorran",
    "Angolan",
    "Antiguan, Barbudan",
    "Argentine",
    "Armenian",
    "Aruban",
    "Australian",
  ];

  static MEALS_LIMIT = 25;

  constructor() {
    this.router = new PageRouter();
    this.homeMeals = [];
    this.activeMeal = null;
    this.activeMealNutrition = null;
    this.productsList = [];
    this.searchTimer = null;
    this.recipesViewMode = "grid";
  }

  async init() {
    this.setupRoutes();
    this.setupEvents();
    this.buildCategoryGrid();
    this.buildAreaFilters();
    await this.loadHomeMeals();
    this.drawFoodLog();
    this.router.start();
    this.hideOverlay();
  }

  // routes
  setupRoutes() {
    this.router
      .on("#home", () => {
        PageRouter.show(
          "search-filters-section",
          "meal-categories-section",
          "all-recipes-section"
        );
      })
      .on("#products", () => {
        PageRouter.show("products-section");
      })
      .on("#foodlog", () => {
        PageRouter.show("foodlog-section");
        this.drawFoodLog();
      })
      .on("#details/:id", (id) => {
        PageRouter.show("meal-details");
        this.loadMealDetails(id);
        window.scrollTo({ top: 0, behavior: "auto" });
      });
  }

  // event listeners
  setupEvents() {
    document.querySelectorAll("#sidebar .nav-link").forEach((link) => {
      link.addEventListener("click", (e) => {
        e.preventDefault();
        const txt =
          link.querySelector("span")?.textContent.trim().toLowerCase() || "";
        if (txt.includes("scanner") || txt.includes("product")) {
          window.location.hash = "#products";
        } else if (txt.includes("food log") || txt.includes("log")) {
          window.location.hash = "#foodlog";
        } else {
          window.location.hash = "#home";
        }
        this.closeSidebar();
      });
    });

    document
      .getElementById("header-menu-btn")
      ?.addEventListener("click", () => this.openSidebar());
    document
      .getElementById("sidebar-close-btn")
      ?.addEventListener("click", () => this.closeSidebar());
    document
      .getElementById("sidebar-overlay")
      ?.addEventListener("click", () => this.closeSidebar());
    document
      .getElementById("back-to-meals-btn")
      ?.addEventListener("click", () => {
        window.location.hash = "#home";
      });

    document.getElementById("search-input")?.addEventListener("input", (e) => {
      clearTimeout(this.searchTimer);
      const val = e.target.value;
      this.searchTimer = setTimeout(() => this.handleSearch(val), 400);
    });

    document
      .getElementById("categories-view-all-btn")
      ?.addEventListener("click", () => {
        this.drawMealsGrid(this.homeMeals);
        document
          .getElementById("all-recipes-section")
          ?.scrollIntoView({ behavior: "smooth" });
      });

    const grid = document.getElementById("recipes-grid");
    document.getElementById("grid-view-btn")?.addEventListener("click", (e) => {
      this.recipesViewMode = "grid";
      grid?.classList.remove("grid-cols-1", "grid-cols-2");
      grid?.classList.add("grid-cols-4");
      grid?.querySelectorAll(".recipe-card").forEach((card) => {
        card.classList.remove("recipe-card--list");
      });
      this.setActiveViewBtn(e.currentTarget);
    });
    document.getElementById("list-view-btn")?.addEventListener("click", (e) => {
      this.recipesViewMode = "list";
      grid?.classList.remove("grid-cols-4", "grid-cols-1");
      grid?.classList.add("grid-cols-2");
      grid?.querySelectorAll(".recipe-card").forEach((card) => {
        card.classList.add("recipe-card--list");
      });
      this.setActiveViewBtn(e.currentTarget);
    });

    document
      .getElementById("log-meal-btn")
      ?.addEventListener("click", () => this.openLogModal());

    document
      .getElementById("clear-foodlog")
      ?.addEventListener("click", async () => {
        const ok = await Notification.confirm(
          "This will delete all logged items.",
          "Clear food log?"
        );
        if (!ok) return;
        LogStore.clearAll();
        this.drawFoodLog();
        Notification.show("Food log cleared");
      });

    document
      .getElementById("search-product-btn")
      ?.addEventListener("click", () => this.handleProductSearch());
    document
      .getElementById("product-search-input")
      ?.addEventListener("keypress", (e) => {
        if (e.key === "Enter") this.handleProductSearch();
      });

    document
      .getElementById("lookup-barcode-btn")
      ?.addEventListener("click", () => this.handleBarcodeLookup());
    document
      .getElementById("barcode-input")
      ?.addEventListener("keypress", (e) => {
        if (e.key === "Enter") this.handleBarcodeLookup();
      });

    document.querySelectorAll(".product-category-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const tag =
          App.CATEGORY_TAGS[btn.dataset.category] || btn.dataset.category;
        await this.searchProductsByTag(tag, btn.textContent.trim());
      });
    });

    document.querySelectorAll(".nutri-score-filter").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".nutri-score-filter").forEach((b) => {
          b.classList.remove("bg-emerald-600", "text-white");
        });
        btn.classList.add("bg-emerald-600", "text-white");
        this.filterByGrade(btn.dataset.grade);
      });
    });
  }

  setActiveViewBtn(btn) {
    document.querySelectorAll("#view-toggle button").forEach((b) => {
      b.classList.remove("bg-white", "shadow-sm");
      b.querySelector("i")?.classList.replace("text-gray-700", "text-gray-500");
    });
    btn.classList.add("bg-white", "shadow-sm");
    btn.querySelector("i")?.classList.replace("text-gray-500", "text-gray-700");
  }

  // load home page meals
  async loadHomeMeals() {
    const grid = document.getElementById("recipes-grid");
    if (grid) grid.innerHTML = new LoadingSpinner(8).render();

    const queries = [
      "chicken",
      "beef",
      "pasta",
      "salmon",
      "soup",
      "salad",
      "lamb",
      "vegetarian",
      "shrimp",
      "rice",
    ];
    const batches = await Promise.all(
      queries.map((q) => DataService.searchMeals(q))
    );

    const seen = new Set();
    const all = [];
    for (const batch of batches) {
      for (const meal of batch) {
        if (!meal.idMeal || seen.has(meal.idMeal)) continue;
        seen.add(meal.idMeal);
        all.push(meal);
      }
    }

    this.homeMeals = all;
    this.drawMealsGrid(all.slice(0, App.MEALS_LIMIT));
  }

  drawMealsGrid(meals) {
    const grid = document.getElementById("recipes-grid");
    const countEl = document.getElementById("recipes-count");
    if (!grid) return;

    if (!meals || !meals.length) {
      grid.innerHTML = new EmptyState({
        icon: "fa-utensils",
        title: "No recipes found",
        subtitle: "Try a different search term or filter",
      }).render();
      if (countEl) countEl.textContent = "Showing 0 recipes";
      return;
    }

    grid.innerHTML = meals.map((m) => new RecipeCard(m).render()).join("");
    if (countEl) countEl.textContent = `Showing ${meals.length} recipes`;

    if (this.recipesViewMode === "list") {
      grid.classList.remove("grid-cols-4", "grid-cols-1");
      grid.classList.add("grid-cols-2");
      grid.querySelectorAll(".recipe-card").forEach((card) => {
        card.classList.add("recipe-card--list");
      });
    }

    grid.querySelectorAll(".recipe-card").forEach((card) => {
      const id = card.dataset.mealId;
      if (!id || id === "undefined") return;
      card.addEventListener("click", () => {
        const h = `#details/${id}`;
        if (window.location.hash === h) {
          window.dispatchEvent(new HashChangeEvent("hashchange"));
        } else {
          window.location.hash = h;
        }
      });
    });
  }

  async handleSearch(query) {
    const q = query.trim();
    if (!q) {
      this.drawMealsGrid(this.homeMeals.slice(0, App.MEALS_LIMIT));
      return;
    }

    const grid = document.getElementById("recipes-grid");
    if (grid) grid.innerHTML = new LoadingSpinner(4).render();

    let results = await DataService.searchMeals(q);
    if (!results.length) results = await DataService.getMealsByIngredient(q);
    if (!results.length) {
      const cats = await DataService.getCategories();
      const found = cats.find((c) =>
        c.strCategory.toLowerCase().includes(q.toLowerCase())
      );
      if (found)
        results = await DataService.getMealsByCategory(found.strCategory);
    }

    this.drawMealsGrid(results);
  }

  // category grid
  buildCategoryGrid() {
    const grid = document.getElementById("categories-grid");
    if (!grid) return;

    grid.innerHTML = App.CATEGORIES.map((name) =>
      new CategoryCard({ strCategory: name }).render()
    ).join("");

    grid.querySelectorAll(".category-card").forEach((card) => {
      card.addEventListener("click", async () => {
        const cat = card.dataset.category;
        let meals = await DataService.getMealsByCategory(cat);
        meals = meals.slice(0, 20);
        this.drawMealsGrid(meals);
        const countEl = document.getElementById("recipes-count");
        if (countEl)
          countEl.textContent = `Showing ${meals.length} recipes in "${cat}"`;
        document
          .getElementById("all-recipes-section")
          ?.scrollIntoView({ behavior: "smooth" });
      });
    });
  }

  // area filter buttons
  buildAreaFilters() {
    const row = document.getElementById("area-filters-row");
    if (!row) return;

    const allBtn = `<button class="area-filter-btn px-4 py-1.5 bg-emerald-600 text-white border border-emerald-600 rounded-full font-semibold text-sm whitespace-nowrap transition-all" data-area="">All Cuisines</button>`;
    const areaBtns = App.AREAS.map(
      (a) =>
        `<button class="area-filter-btn px-4 py-1.5 bg-white text-gray-600 border border-gray-200 rounded-full font-medium text-sm whitespace-nowrap hover:border-emerald-400 hover:text-emerald-600 transition-all" data-area="${a}">${a}</button>`
    ).join("");

    row.innerHTML = allBtn + areaBtns;

    row.querySelectorAll(".area-filter-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        row.querySelectorAll(".area-filter-btn").forEach((b) => {
          b.classList.remove(
            "bg-emerald-600",
            "text-white",
            "border-emerald-600"
          );
          b.classList.add("bg-white", "text-gray-600", "border-gray-200");
        });
        btn.classList.remove("bg-white", "text-gray-600", "border-gray-200");
        btn.classList.add("bg-emerald-600", "text-white", "border-emerald-600");

        const area = btn.dataset.area;
        const meals = area
          ? await DataService.getMealsByArea(area)
          : this.homeMeals.slice(0, App.MEALS_LIMIT);

        this.drawMealsGrid(meals);
        const countEl = document.getElementById("recipes-count");
        if (countEl) {
          countEl.textContent = area
            ? `Showing ${meals.length} recipes from "${area}"`
            : `Showing ${meals.length} recipes`;
        }
        document
          .getElementById("all-recipes-section")
          ?.scrollIntoView({ behavior: "smooth" });
      });
    });
  }

  async loadMealDetails(id) {
    const meal = await DataService.getMealById(id);
    if (!meal) {
      Notification.error("Could not load recipe. Please try again.");
      window.location.hash = "#home";
      return;
    }

    this.activeMeal = meal;
    this.activeMealNutrition = null;

    this.drawMealPage(meal, null);
    this.showNutritionSpinner();

    let nutrition = null;
    if (DataService.getUsdaKey()) {
      nutrition = await this.fetchRealNutrition(meal);
    }
    if (!nutrition) {
      nutrition = this.estimateNutrition(meal);
    }

    if (this.activeMeal !== meal) return;

    this.activeMealNutrition = nutrition;
    this.updateHeroCalories(nutrition);
    this.drawNutritionPanel(nutrition);
  }

  showNutritionSpinner() {
    const heroCalEl = document.getElementById("hero-calories");
    if (heroCalEl) heroCalEl.textContent = "—";
    const heroSrvEl = document.getElementById("hero-servings");
    if (heroSrvEl) heroSrvEl.textContent = "—";

    const panel = document.getElementById("nutrition-facts-container");
    if (panel) {
      panel.innerHTML = `
        <div class="flex flex-col items-center justify-center py-10 text-gray-400">
          <i class="fa-solid fa-spinner fa-spin text-2xl mb-3"></i>
          <p class="text-sm font-medium">Calculating nutrition…</p>
        </div>`;
    }
  }

  updateHeroCalories(n) {
    const calEl = document.getElementById("hero-calories");
    if (calEl) calEl.textContent = `${n.calories} cal/serving`;
    const srvEl = document.getElementById("hero-servings");
    if (srvEl) srvEl.textContent = `${n.servings} servings`;
  }

  getIngredients(meal) {
    const list = [];
    for (let i = 1; i <= 20; i++) {
      const name = (meal[`strIngredient${i}`] || "").trim();
      const measure = (meal[`strMeasure${i}`] || "").trim();
      if (name) list.push({ name, measure });
    }
    return list;
  }

  estimateNutrition(meal) {
    const ings = this.getIngredients(meal).length;
    const cal = 300 + ings * 35;
    return {
      calories: cal,
      protein: Math.round((cal * 0.18) / 4),
      carbs: Math.round((cal * 0.45) / 4),
      fat: Math.round((cal * 0.3) / 9),
      fiber: Math.round(ings * 0.6),
      sugar: Math.round((cal * 0.08) / 4),
      satFat: Math.round((cal * 0.1) / 9),
      cholesterol: Math.round(ings * 3.2),
      sodium: Math.round(cal * 1.4),
      servings: 4,
      isEstimate: true,
    };
  }

  async fetchRealNutrition(meal) {
    const key = DataService.getUsdaKey();
    if (!key) return null;

    const lines = this.getIngredients(meal)
      .filter((i) => i.name)
      .map((i) => `${i.measure || ""} ${i.name}`.trim());

    if (!lines.length) return null;

    const result = await DataService.analyzeNutrition(meal.strMeal, lines, 4);
    if (!result) return null;

    const ps =
      result.perServing ||
      result.data?.perServing ||
      result.nutrition?.perServing ||
      result.foods?.[0]?.foodNutrients ||
      null;

    if (!ps) return null;

    // USDA foodNutrients array format
    if (Array.isArray(ps)) {
      const find = (frag) => {
        const hit = ps.find((n) =>
          n.nutrientName?.toLowerCase().includes(frag)
        );
        return hit ? hit.value || 0 : 0;
      };
      return {
        calories: Math.round(find("energy")),
        protein: Math.round(find("protein")),
        carbs: Math.round(find("carbohydrate")),
        fat: Math.round(find("fat")),
        fiber: Math.round(find("fiber")),
        sugar: Math.round(find("sugars")),
        satFat: 0,
        cholesterol: 0,
        sodium: 0,
        servings: 4,
        isEstimate: false,
      };
    }

    return {
      calories: Math.round(ps.calories || 0),
      protein: Math.round(ps.protein || 0),
      carbs: Math.round(ps.carbs || 0),
      fat: Math.round(ps.fat || 0),
      fiber: Math.round(ps.fiber || 0),
      sugar: Math.round(ps.sugar || 0),
      satFat: Math.round(ps.saturatedFat || 0),
      cholesterol: Math.round(ps.cholesterol || 0),
      sodium: Math.round(ps.sodium || 0),
      servings: 4,
      isEstimate: false,
    };
  }

  drawMealPage(meal, nutrition) {
    const ings = this.getIngredients(meal);

    // hero image + title
    const heroImg = document.querySelector("#meal-details img");
    if (heroImg) {
      heroImg.src = meal.strMealThumb;
      heroImg.alt = meal.strMeal;
    }
    const heroTitle = document.querySelector("#meal-details h1");
    if (heroTitle) heroTitle.textContent = meal.strMeal;

    // badges
    const badges = document.querySelector(
      "#meal-details .absolute.bottom-0 .flex.items-center.gap-3"
    );
    if (badges) {
      const tagHtml = (meal.strTags || "")
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
        .map(
          (t) =>
            `<span class="px-3 py-1 bg-purple-500 text-white text-sm font-semibold rounded-full">${t}</span>`
        )
        .join("");
      const catBadge = meal.strCategory
        ? `<span class="px-3 py-1 bg-emerald-500 text-white text-sm font-semibold rounded-full">${meal.strCategory}</span>`
        : "";
      const areaBadge = meal.strArea
        ? `<span class="px-3 py-1 bg-blue-500 text-white text-sm font-semibold rounded-full">${meal.strArea}</span>`
        : "";
      badges.innerHTML = catBadge + areaBadge + tagHtml;
    }

    const byId = (id) => document.getElementById(id);
    if (byId("log-meal-btn")) byId("log-meal-btn").dataset.mealId = meal.idMeal;
    if (nutrition) this.updateHeroCalories(nutrition);

    // ingredients
    const ingContainer = document.querySelector(
      "#meal-details .grid.grid-cols-1.md\\:grid-cols-2.gap-3"
    );
    if (ingContainer) {
      ingContainer.innerHTML = ings
        .map(
          (ing) => `
        <div class="flex items-center gap-3 p-3 bg-gray-50 rounded-xl hover:bg-emerald-50 transition-colors">
          <input type="checkbox" class="ingredient-checkbox w-5 h-5 text-emerald-600 rounded border-gray-300" />
          <span class="text-gray-700"><span class="font-medium text-gray-900">${ing.measure}</span> ${ing.name}</span>
        </div>`
        )
        .join("");
    }

    const ingCount = document.querySelector(
      "#meal-details h2 span.text-sm.font-normal"
    );
    if (ingCount) ingCount.textContent = `${ings.length} items`;

    const cards = document.querySelectorAll(
      "#meal-details .bg-white.rounded-2xl.shadow-lg.p-6"
    );
    const instrBox = cards[1]?.querySelector(".space-y-4");
    if (instrBox) {
      const steps = (meal.strInstructions || "")
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean);
      instrBox.innerHTML = steps.length
        ? steps
            .map(
              (step, i) => `
          <div class="flex gap-4 p-4 rounded-xl hover:bg-gray-50 transition-colors">
            <div class="w-10 h-10 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold shrink-0">${
              i + 1
            }</div>
            <p class="text-gray-700 leading-relaxed pt-2">${step}</p>
          </div>`
            )
            .join("")
        : `<p class="text-gray-400 text-sm">No instructions available.</p>`;
    }

    const iframe = document.querySelector("#meal-details iframe");
    const videoCard = cards[2];
    if (iframe && meal.strYoutube) {
      const m = meal.strYoutube.match(
        /(?:v=|youtu\.be\/|embed\/)([A-Za-z0-9_-]{6,})/
      );
      const videoId = m ? m[1] : null;
      if (videoId) {
        if (videoId) {
          iframe.src = `https://www.youtube.com/embed/${videoId}`;
        }
        iframe.onload = () => {
          setTimeout(() => {
            try {
              if (iframe.contentWindow.location.href === "about:blank") {
                this.showYoutubeFallback(videoCard, meal.strYoutube);
              }
            } catch (e) {}
          }, 3000);
        };
        if (videoCard) videoCard.style.display = "";

        iframe.onerror = () =>
          this.showYoutubeFallback(videoCard, meal.strYoutube);
      } else {
        if (videoCard) videoCard.style.display = "none";
      }
    } else if (videoCard) {
      videoCard.style.display = "none";
    }

    // source link
    const srcCard = document.getElementById("recipe-source-card");
    const srcLink = document.getElementById("recipe-source-link");
    if (srcCard && srcLink) {
      if (meal.strSource) {
        srcLink.href = meal.strSource;
        srcCard.style.display = "";
      } else {
        srcCard.style.display = "none";
      }
    }

    if (nutrition) this.drawNutritionPanel(nutrition);
  }

  showYoutubeFallback(container, url) {
    if (!container) return;
    container.innerHTML = `
      <div class="p-6">
        <h2 class="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
          <i class="fa-solid fa-video text-red-500"></i> Video Tutorial
        </h2>
        <div class="flex items-center justify-center bg-gray-100 rounded-xl p-8">
          <a href="${url}" target="_blank" rel="noopener"
            class="flex items-center gap-3 px-6 py-3 bg-red-600 text-white rounded-xl font-semibold hover:bg-red-700 transition-all">
            <i class="fa-brands fa-youtube text-xl"></i>
            Watch on YouTube
          </a>
        </div>
      </div>`;
  }

  drawNutritionPanel(n) {
    const container = document.getElementById("nutrition-facts-container");
    if (!container) return;

    const badge = n.isEstimate
      ? `<span class="text-xs px-2 py-1 bg-amber-100 text-amber-700 rounded-full font-semibold"><i class="fa-solid fa-triangle-exclamation mr-1"></i>Estimated</span>`
      : `<span class="text-xs px-2 py-1 bg-emerald-100 text-emerald-700 rounded-full font-semibold"><i class="fa-solid fa-circle-check mr-1"></i>USDA data</span>`;

    const keyBtn = n.isEstimate
      ? `<button id="set-usda-key-btn" class="text-xs text-emerald-600 hover:text-emerald-700 font-semibold mb-3 underline block">
          <i class="fa-solid fa-key mr-1"></i>Add USDA API key for real nutrition data
        </button>`
      : "";

    container.innerHTML = `
      <div class="flex items-center justify-between mb-4">
        <p class="text-sm text-gray-500">Per serving</p>${badge}
      </div>
      ${keyBtn}
      <div class="text-center py-4 mb-4 bg-gradient-to-br from-emerald-50 to-teal-50 rounded-xl">
        <p class="text-sm text-gray-600">Calories per serving</p>
        <p class="text-4xl font-bold text-emerald-600">${n.calories}</p>
        <p class="text-xs text-gray-500 mt-1">Total: ${
          n.calories * n.servings
        } cal</p>
      </div>
      <div class="space-y-4">
        ${this.nutriRow("Protein", "bg-emerald-500", n.protein, 50)}
        ${this.nutriRow("Carbs", "bg-blue-500", n.carbs, 250)}
        ${this.nutriRow("Fat", "bg-purple-500", n.fat, 65)}
        ${this.nutriRow("Fiber", "bg-orange-500", n.fiber, 30)}
        ${this.nutriRow("Sugar", "bg-pink-500", n.sugar, 50)}
        ${this.nutriRow("Saturated Fat", "bg-red-500", n.satFat, 20)}
      </div>
      <div class="mt-6 pt-6 border-t border-gray-100">
        <h3 class="text-sm font-semibold text-gray-900 mb-3">Other</h3>
        <div class="grid grid-cols-2 gap-3 text-sm">
          <div class="flex justify-between"><span class="text-gray-600">Cholesterol</span><span class="font-medium">${
            n.cholesterol
          }mg</span></div>
          <div class="flex justify-between"><span class="text-gray-600">Sodium</span><span class="font-medium">${
            n.sodium
          }mg</span></div>
        </div>
      </div>`;

    document
      .getElementById("set-usda-key-btn")
      ?.addEventListener("click", () => this.askForUsdaKey());
  }

  nutriRow(label, color, val, max) {
    const pct = Math.min(100, Math.round((val / max) * 100));
    return `
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2">
          <div class="w-3 h-3 rounded-full ${color}"></div>
          <span class="text-gray-700">${label}</span>
        </div>
        <span class="font-bold text-gray-900">${val}g</span>
      </div>
      <div class="w-full bg-gray-100 rounded-full h-2">
        <div class="${color} h-2 rounded-full" style="width:${pct}%"></div>
      </div>`;
  }

  openLogModal() {
    const meal = this.activeMeal;
    if (!meal) return;

    if (!this.activeMealNutrition) {
      Notification.info("Still calculating nutrition, try again in a second");
      return;
    }

    const nutrition = this.activeMealNutrition;
    const modal = document.getElementById("log-meal-modal");
    if (!modal) return;

    const thumb = document.getElementById("lm-thumb");
    if (thumb) {
      thumb.src = meal.strMealThumb;
      thumb.alt = meal.strMeal;
    }
    const nameEl = document.getElementById("lm-name");
    if (nameEl) nameEl.textContent = meal.strMeal;

    const srvInput = document.getElementById("lm-servings");
    if (srvInput) srvInput.value = "1";

    const updateNums = (srv) => {
      const s = Math.max(0.5, Number(srv) || 1);
      const set = (id, base, suf) => {
        const el = document.getElementById(id);
        if (el) el.textContent = `${Math.round(base * s)}${suf}`;
      };
      set("lm-cal", nutrition.calories, "");
      set("lm-prot", nutrition.protein, "g");
      set("lm-carbs", nutrition.carbs, "g");
      set("lm-fat", nutrition.fat, "g");
    };

    updateNums(1);
    modal.style.setProperty("display", "flex", "important");
    document.body.style.overflow = "hidden";

    // clone buttons to avoid stacking listeners
    const dec = document.getElementById("lm-dec");
    const inc = document.getElementById("lm-inc");
    const newDec = dec?.cloneNode(true);
    const newInc = inc?.cloneNode(true);
    dec?.parentNode?.replaceChild(newDec, dec);
    inc?.parentNode?.replaceChild(newInc, inc);

    newDec?.addEventListener("click", () => {
      const v = Math.max(0.5, (Number(srvInput.value) || 1) - 0.5);
      srvInput.value = v;
      updateNums(v);
    });
    newInc?.addEventListener("click", () => {
      const v = Math.min(20, (Number(srvInput.value) || 1) + 0.5);
      srvInput.value = v;
      updateNums(v);
    });
    srvInput?.addEventListener("input", () => updateNums(srvInput.value));

    const close = () => {
      modal.style.setProperty("display", "none", "important");
      document.body.style.overflow = "";
    };

    document
      .getElementById("log-meal-modal-backdrop")
      ?.addEventListener("click", close, { once: true });
    document
      .getElementById("lm-cancel")
      ?.addEventListener("click", close, { once: true });

    document.getElementById("lm-confirm")?.addEventListener(
      "click",
      () => {
        const servings = Math.max(0.5, Number(srvInput?.value) || 1);

        LogStore.addEntry({
          id: meal.idMeal,
          name: meal.strMeal,
          image: meal.strMealThumb,
          calories: Math.round(nutrition.calories * servings),
          protein: Math.round(nutrition.protein * servings),
          carbs: Math.round(nutrition.carbs * servings),
          fat: Math.round(nutrition.fat * servings),
          type: "meal",
        });
        Notification.show(`"${meal.strMeal}" added to your Food Log`);
        this.drawFoodLog();
        close();
      },
      { once: true }
    );
  }

  async askForUsdaKey() {
    let key = null;
    if (window.Swal) {
      const { value } = await window.Swal.fire({
        title: "USDA API key",
        input: "text",
        inputPlaceholder: "Paste your USDA FoodData Central API key",
        confirmButtonText: "Save",
        showCancelButton: true,
        footer:
          '<a href="https://fdc.nal.usda.gov/api-key-signup.html" target="_blank" rel="noopener">Get a free USDA API key</a>',
      });
      key = value;
    } else {
      key = window.prompt("Paste your USDA FoodData Central API key:");
    }

    if (!key || !key.trim()) return;
    DataService.saveUsdaKey(key);
    Notification.show(
      "USDA API key saved. Loading real nutrition data…",
      "info"
    );

    const meal = this.activeMeal;
    if (!meal) return;
    this.showNutritionSpinner();
    const realNutrition = await this.fetchRealNutrition(meal);
    if (realNutrition) {
      this.activeMealNutrition = realNutrition;
      this.updateHeroCalories(realNutrition);
      this.drawNutritionPanel(realNutrition);
    } else {
      Notification.error("Could not get USDA data for this recipe");
    }
  }

  animateValue(el, target, suffix = "", duration = 900) {
    if (!el) return;
    const start = performance.now();
    const tick = (now) => {
      const progress = Math.min((now - start) / duration, 1);
      const ease = 1 - Math.pow(1 - progress, 3);
      el.textContent = `${Math.round(target * ease)}${suffix}`;
      if (progress < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  // food log page
  drawFoodLog() {
    const entries = LogStore.loadAll();
    const todayStr = new Date().toDateString();
    const todayEntries = entries.filter(
      (e) => new Date(e.loggedAt).toDateString() === todayStr
    );

    const listEl = document.getElementById("logged-items-list");
    const clearBtn = document.getElementById("clear-foodlog");
    const headingEl = document.getElementById("foodlog-items-heading");

    const dateEl = document.getElementById("foodlog-date");
    if (dateEl) {
      dateEl.textContent = new Date().toLocaleDateString(undefined, {
        weekday: "long",
        month: "short",
        day: "numeric",
      });
    }

    if (headingEl)
      headingEl.textContent = `Logged Items (${todayEntries.length})`;
    if (clearBtn)
      clearBtn.style.display = todayEntries.length > 0 ? "" : "none";

    if (listEl) {
      if (!todayEntries.length) {
        listEl.innerHTML = `
          <div class="text-center py-10 text-gray-400">
            <div class="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <i class="fa-solid fa-utensils text-2xl text-gray-300"></i>
            </div>
            <p class="font-semibold text-gray-500 text-base mb-1">No food logged today</p>
            <p class="text-sm text-gray-400 mb-5">Start tracking your nutrition by logging meals or scanning products</p>
            <div class="flex items-center justify-center gap-3">
              <button class="foodlog-browse-btn px-5 py-2.5 bg-emerald-600 text-white text-sm font-semibold rounded-xl hover:bg-emerald-700 transition-all">
                <i class="fa-solid fa-plus mr-1.5"></i>Browse Recipes
              </button>
              <button class="foodlog-scan-btn px-5 py-2.5 bg-blue-600 text-white text-sm font-semibold rounded-xl hover:bg-blue-700 transition-all">
                <i class="fa-solid fa-barcode mr-1.5"></i>Scan Product
              </button>
            </div>
          </div>`;
        listEl
          .querySelector(".foodlog-browse-btn")
          ?.addEventListener("click", () => {
            window.location.hash = "#home";
          });
        listEl
          .querySelector(".foodlog-scan-btn")
          ?.addEventListener("click", () => {
            window.location.hash = "#products";
          });
      } else {
        listEl.innerHTML = todayEntries
          .map((e) => new FoodLogItem(e).render())
          .join("");
        listEl.querySelectorAll(".remove-log-item-btn").forEach((btn) => {
          btn.addEventListener("click", () => {
            LogStore.deleteEntry(btn.dataset.logId);
            this.drawFoodLog();
          });
        });
      }
    }

    this.updateMacroBars(LogStore.getTodayTotals());
    this.drawWeekCalendar(entries);
    this.drawWeekStats(entries);
  }

  updateMacroBars(totals) {
    const goals = LogStore.GOALS;
    const macros = [
      {
        key: "calories",
        goal: goals.calories,
        color: "bg-emerald-500",
        valId: "fl-cal-val",
        pctId: "fl-cal-pct",
        barId: "fl-cal-bar",
        unit: "kcal",
      },
      {
        key: "protein",
        goal: goals.protein,
        color: "bg-blue-500",
        valId: "fl-prot-val",
        pctId: "fl-prot-pct",
        barId: "fl-prot-bar",
        unit: "g",
      },
      {
        key: "carbs",
        goal: goals.carbs,
        color: "bg-amber-500",
        valId: "fl-carb-val",
        pctId: "fl-carb-pct",
        barId: "fl-carb-bar",
        unit: "g",
      },
      {
        key: "fat",
        goal: goals.fat,
        color: "bg-purple-500",
        valId: "fl-fat-val",
        pctId: "fl-fat-pct",
        barId: "fl-fat-bar",
        unit: "g",
      },
    ];

    for (const macro of macros) {
      const value = Math.round(totals[macro.key]);
      const pct = Math.min(100, Math.round((value / macro.goal) * 100));

      const valEl = document.getElementById(macro.valId);
      const pctEl = document.getElementById(macro.pctId);
      const barEl = document.getElementById(macro.barId);

      if (valEl) {
        const suffix = macro.unit === "kcal" ? " kcal" : " g";
        this.animateValue(valEl, value, suffix);
      }
      if (pctEl) this.animateValue(pctEl, pct, "%");

      if (barEl) {
        barEl.style.transition = "width 0.9s cubic-bezier(0.22, 1, 0.36, 1)";
        barEl.style.width = "0%";
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            barEl.style.width = `${pct}%`;
          })
        );
        barEl.className = barEl.className.replace(
          /bg-\w+-\d+/,
          pct >= 100 ? "bg-red-500" : macro.color
        );
      }
    }
  }

  makeKey(d) {
    return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  }

  drawWeekCalendar(allEntries) {
    const container = document.getElementById("weekly-calendar");
    if (!container) return;

    const today = new Date();
    const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const weekStart = new Date(today);
    weekStart.setDate(today.getDate() - today.getDay());

    const calMap = {};
    const itemsMap = {};
    for (const e of allEntries) {
      const k = this.makeKey(new Date(e.loggedAt));
      calMap[k] = (calMap[k] || 0) + (Number(e.calories) || 0);
      itemsMap[k] = (itemsMap[k] || 0) + 1;
    }

    let html = "";
    for (let i = 0; i < 7; i++) {
      const d = new Date(weekStart);
      d.setDate(weekStart.getDate() + i);
      const isToday =
        d.getDate() === today.getDate() &&
        d.getMonth() === today.getMonth() &&
        d.getFullYear() === today.getFullYear();
      const k = this.makeKey(d);
      const kcal = calMap[k] || 0;
      const items = itemsMap[k] || 0;

      html += `
        <div class="flex flex-col items-center gap-1 ${
          isToday ? "bg-indigo-50 rounded-xl py-3 px-2" : "py-3 px-2"
        }">
          <span class="text-xs font-medium ${
            isToday ? "text-indigo-500" : "text-gray-400"
          }">${dayNames[d.getDay()]}</span>
          <span class="text-base font-bold ${
            isToday ? "text-indigo-600" : "text-gray-700"
          }">${d.getDate()}</span>
          <span class="text-sm font-bold ${
            kcal > 0 ? "text-emerald-500" : "text-gray-300"
          }">${kcal > 0 ? Math.round(kcal) : "0"}</span>
          <span class="text-[11px] text-gray-400">kcal</span>
          ${
            items > 0
              ? `<span class="text-[11px] text-gray-400">${items} item${
                  items !== 1 ? "s" : ""
                }</span>`
              : ""
          }
        </div>`;
    }
    container.innerHTML = html;
  }

  drawWeekStats(allEntries) {
    const today = new Date();
    const weekStart = new Date(today);
    weekStart.setDate(today.getDate() - today.getDay());
    weekStart.setHours(0, 0, 0, 0);

    const weekEntries = allEntries.filter(
      (e) => new Date(e.loggedAt) >= weekStart
    );

    const calMap = {};
    for (const e of weekEntries) {
      const k = this.makeKey(new Date(e.loggedAt));
      calMap[k] = (calMap[k] || 0) + (Number(e.calories) || 0);
    }

    const dayKeys = Object.keys(calMap);
    const totalCal = dayKeys.reduce((s, k) => s + calMap[k], 0);
    const avg = dayKeys.length ? Math.round(totalCal / dayKeys.length) : 0;
    const onGoal = dayKeys.filter(
      (k) => calMap[k] <= LogStore.GOALS.calories
    ).length;

    const setText = (id, txt) => {
      const el = document.getElementById(id);
      if (el) el.textContent = txt;
    };
    setText("fl-weekly-avg", `${avg} kcal`);
    setText(
      "fl-weekly-items",
      `${weekEntries.length} item${weekEntries.length !== 1 ? "s" : ""}`
    );
    setText("fl-days-on-goal", `${onGoal} / 7`);
  }

  // products page
  async handleProductSearch() {
    const input = document.getElementById("product-search-input");
    const q = input?.value.trim();
    if (!q) {
      Notification.error("Please enter a product name");
      return;
    }
    await this.doProductSearch(q);
  }

  async handleBarcodeLookup() {
    const input = document.getElementById("barcode-input");
    const barcode = input?.value.trim();
    if (!barcode) {
      Notification.error("Please enter a barcode number");
      return;
    }

    const countEl = document.getElementById("products-count");
    if (countEl) countEl.textContent = "Looking up barcode…";

    const products = await DataService.getProductByBarcode(barcode);
    this.drawProductsGrid(products);
    if (!products.length)
      Notification.error("No product found for that barcode");
  }

  async doProductSearch(query) {
    const countEl = document.getElementById("products-count");
    if (countEl) countEl.textContent = "Searching…";
    this.toggleProductLoading(true);
    const products = await DataService.searchProducts(query);
    this.productsList = products;
    this.drawProductsGrid(products);
  }

  async searchProductsByTag(tag, label) {
    const countEl = document.getElementById("products-count");
    if (countEl) countEl.textContent = `Searching ${label}…`;
    this.toggleProductLoading(true);
    const products = await DataService.getProductsByCategory(tag);
    this.productsList = products;
    this.drawProductsGrid(products, label);
  }

  toggleProductLoading(on) {
    document
      .getElementById("products-loading")
      ?.classList.toggle("hidden", !on);
    document.getElementById("products-empty")?.classList.add("hidden");
    const grid = document.getElementById("products-grid");
    if (on && grid) grid.innerHTML = "";
  }

  drawProductsGrid(products, label = "") {
    const grid = document.getElementById("products-grid");
    const countEl = document.getElementById("products-count");
    const emptyEl = document.getElementById("products-empty");
    if (!grid) return;

    this.toggleProductLoading(false);

    if (!products || !products.length) {
      grid.innerHTML = "";
      emptyEl?.classList.remove("hidden");
      if (countEl)
        countEl.textContent = label
          ? `No products found in ${label}`
          : "No results";
      return;
    }

    emptyEl?.classList.add("hidden");
    if (countEl) countEl.textContent = `Found ${products.length} products`;
    grid.innerHTML = products
      .map((p, i) => new ProductCard(p, i).render())
      .join("");

    grid.querySelectorAll(".add-product-log-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const idx = Number(btn.dataset.index);
        const p = products[idx];
        const n = p.nutriments || {};
        LogStore.addEntry({
          id: p.code || `product-${idx}`,
          name: p.product_name || "Unnamed product",
          image: p.image_front_small_url || p.image_url || "",
          calories: Math.round(n["energy-kcal_100g"] || 0),
          protein: Math.round(n["proteins_100g"] || 0),
          carbs: Math.round(n["carbohydrates_100g"] || 0),
          fat: Math.round(n["fat_100g"] || 0),
          type: "product",
        });
        Notification.show(`"${p.product_name || "Product"}" added to Food Log`);
        this.drawFoodLog();
      });
    });
  }

  filterByGrade(grade) {
    if (!grade) {
      this.drawProductsGrid(this.productsList);
      return;
    }
    const filtered = this.productsList.filter(
      (p) => (p.nutrition_grades || "").toLowerCase() === grade
    );
    this.drawProductsGrid(filtered);
    if (!filtered.length)
      Notification.show(
        `No products with Nutri-Score ${grade.toUpperCase()} found`
      );
  }

  openSidebar() {
    document.getElementById("sidebar")?.classList.add("open");
    document.getElementById("sidebar-overlay")?.classList.add("active");
  }

  closeSidebar() {
    document.getElementById("sidebar")?.classList.remove("open");
    document.getElementById("sidebar-overlay")?.classList.remove("active");
  }

  hideOverlay() {
    const overlay = document.getElementById("app-loading-overlay");
    if (!overlay) return;
    overlay.classList.add("opacity-0");
    setTimeout(() => {
      overlay.style.display = "none";
    }, 500);
  }
}

document.addEventListener("DOMContentLoaded", () => {
  const app = new App();
  app.init();
});
