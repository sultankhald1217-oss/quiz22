function shorten(text, max) {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > max ? clean.slice(0, max) + "..." : clean;
}

export class RecipeCard {
  constructor(meal) {
    this.meal = meal;
  }

  getPreview() {
    const instructions = (this.meal.strInstructions || "").trim();
    if (instructions) return shorten(instructions, 110);

    const parts = [];
    for (let i = 1; i <= 20; i++) {
      const name = (this.meal[`strIngredient${i}`] || "").trim();
      const measure = (this.meal[`strMeasure${i}`] || "").trim();
      if (!name) break;
      parts.push(measure ? `${measure} ${name}` : name);
    }

    return parts.length
      ? shorten(parts.join(", "), 110)
      : "Click to view full recipe & nutrition info.";
  }

  render() {
    const {
      idMeal: id,
      strMeal: title,
      strMealThumb: thumb,
      strCategory: cat,
      strArea: area,
    } = this.meal;

    const catTag = cat
      ? `<span class="px-2 py-1 bg-white/90 backdrop-blur-sm text-xs font-semibold rounded-lg"><i class="fa-solid fa-tag mr-1 text-emerald-600"></i>${cat}</span>`
      : "";
    const areaTag = area
      ? `<span class="px-2 py-1 bg-white/90 backdrop-blur-sm text-xs font-semibold rounded-lg"><i class="fa-solid fa-globe mr-1 text-blue-600"></i>${area}</span>`
      : "";

    return `
      <div class="recipe-card bg-white rounded-xl overflow-hidden shadow-sm hover:shadow-lg transition-all cursor-pointer group" data-meal-id="${id}">
        <div class="relative h-48 overflow-hidden">
          <img
            class="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
            src="${thumb}"
            alt="${title}"
            loading="lazy"
          />
          <div class="absolute bottom-3 left-3 flex gap-2">
            ${catTag}${areaTag}
          </div>
        </div>
        <div class="p-4">
          <h3 class="text-base font-bold text-gray-900 mb-1 group-hover:text-emerald-600 transition-colors line-clamp-1">${title}</h3>
          <p class="text-xs text-gray-600 mb-3 line-clamp-2">${this.getPreview()}</p>
          <div class="flex items-center justify-between text-xs">
            <span class="font-semibold text-gray-900">
              <i class="fa-solid fa-utensils text-emerald-600 mr-1"></i>${
                cat || "—"
              }
            </span>
            <span class="font-semibold text-gray-500">
              <i class="fa-solid fa-globe text-blue-500 mr-1"></i>${area || "—"}
            </span>
          </div>
        </div>
      </div>`;
  }
}

export class CategoryCard {
  static ICON_MAP = {
    Beef: "fa-drumstick-bite",
    Chicken: "fa-drumstick-bite",
    Dessert: "fa-cake-candles",
    Lamb: "fa-drumstick-bite",
    Miscellaneous: "fa-bowl-rice",
    Pasta: "fa-bowl-food",
    Pork: "fa-bacon",
    Seafood: "fa-fish",
    Side: "fa-plate-wheat",
    Starter: "fa-utensils",
    Vegan: "fa-leaf",
    Vegetarian: "fa-seedling",
  };

  static COLOR_MAP = {
    Beef: ["red", "rose"],
    Chicken: ["amber", "orange"],
    Dessert: ["pink", "rose"],
    Lamb: ["orange", "amber"],
    Miscellaneous: ["slate", "gray"],
    Pasta: ["yellow", "amber"],
    Pork: ["rose", "red"],
    Seafood: ["cyan", "blue"],
    Side: ["green", "emerald"],
    Starter: ["teal", "cyan"],
    Vegan: ["emerald", "green"],
    Vegetarian: ["lime", "green"],
  };

  constructor(cat) {
    this.cat = cat;
  }

  render() {
    const name = this.cat.strCategory;
    const icon = CategoryCard.ICON_MAP[name] || "fa-utensils";
    const [c1, c2] = CategoryCard.COLOR_MAP[name] || ["emerald", "teal"];

    return `
      <div class="category-card bg-gradient-to-br from-${c1}-50 to-${c2}-50 rounded-xl p-3 border border-${c1}-200 hover:border-${c1}-400 hover:shadow-md cursor-pointer transition-all group" data-category="${name}">
        <div class="flex items-center gap-2.5">
          <div class="text-white w-9 h-9 bg-gradient-to-br from-${c1}-400 to-${c2}-500 rounded-lg flex items-center justify-center group-hover:scale-110 transition-transform shadow-sm">
            <i class="fa-solid ${icon} text-sm"></i>
          </div>
          <div>
            <h3 class="text-sm font-bold text-gray-900">${name}</h3>
          </div>
        </div>
      </div>`;
  }
}

export class ProductCard {
  static GRADE_COLORS = {
    a: "bg-green-500",
    b: "bg-lime-500",
    c: "bg-yellow-500",
    d: "bg-orange-500",
    e: "bg-red-500",
  };

  constructor(product, idx) {
    this.product = product;
    this.idx = idx;
  }

  render() {
    const p = this.product;
    const n = p.nutriments || {};
    const grade = (
      p.nutrition_grades ||
      p.nutrition_grade_fr ||
      ""
    ).toLowerCase();
    const gradeColor = ProductCard.GRADE_COLORS[grade] || "bg-gray-400";
    const nova = p.nova_group || "—";
    const kcal = Math.round(n["energy-kcal_100g"] || 0);

    const gradeBadge = grade
      ? `<div class="absolute top-2 left-2 ${gradeColor} text-white text-xs font-bold px-2 py-1 rounded uppercase">Nutri-Score ${grade.toUpperCase()}</div>`
      : "";

    const macroCell = (bg, text, val, label) =>
      `<div class="${bg} rounded p-1.5"><p class="text-xs font-bold ${text}">${val.toFixed(
        1
      )}g</p><p class="text-[10px] text-gray-500">${label}</p></div>`;

    return `
      <div class="product-card bg-white rounded-xl overflow-hidden shadow-sm hover:shadow-lg transition-all cursor-pointer group" data-index="${
        this.idx
      }">
        <div class="relative h-40 bg-gray-100 flex items-center justify-center overflow-hidden">
          <img
            class="w-full h-full object-contain group-hover:scale-110 transition-transform duration-300"
            src="${p.image_front_small_url || p.image_url || ""}"
            alt="${p.product_name || "Product"}"
            loading="lazy"
            onerror="this.src='https://via.placeholder.com/150x150?text=No+Image'"
          />
          ${gradeBadge}
          <div class="absolute top-2 right-2 bg-lime-500 text-white text-xs font-bold w-6 h-6 rounded-full flex items-center justify-center" title="NOVA ${nova}">${nova}</div>
        </div>
        <div class="p-4">
          <p class="text-xs text-emerald-600 font-semibold mb-1 truncate">${
            p.brands || "Unknown brand"
          }</p>
          <h3 class="font-bold text-gray-900 mb-2 line-clamp-2 group-hover:text-emerald-600 transition-colors">${
            p.product_name || "Unnamed product"
          }</h3>
          <div class="flex items-center gap-3 text-xs text-gray-500 mb-3">
            <span><i class="fa-solid fa-weight-scale mr-1"></i>${
              p.quantity || "—"
            }</span>
            <span><i class="fa-solid fa-fire mr-1"></i>${kcal} kcal/100g</span>
          </div>
          <div class="grid grid-cols-4 gap-1 text-center mb-3">
            ${macroCell(
              "bg-emerald-50",
              "text-emerald-700",
              n["proteins_100g"] || 0,
              "Protein"
            )}
            ${macroCell(
              "bg-blue-50",
              "text-blue-700",
              n["carbohydrates_100g"] || 0,
              "Carbs"
            )}
            ${macroCell(
              "bg-purple-50",
              "text-purple-700",
              n["fat_100g"] || 0,
              "Fat"
            )}
            ${macroCell(
              "bg-orange-50",
              "text-orange-700",
              n["sugars_100g"] || 0,
              "Sugar"
            )}
          </div>
          <button class="add-product-log-btn w-full py-2 bg-emerald-600 text-white rounded-lg text-sm font-semibold hover:bg-emerald-700 transition-all" data-index="${
            this.idx
          }">
            <i class="fa-solid fa-plus mr-1"></i>Add to Food Log
          </button>
        </div>
      </div>`;
  }
}

export class FoodLogItem {
  constructor(item) {
    this.item = item;
  }

  render() {
    const item = this.item;
    const isMeal = item.type === "meal";
    const icon = isMeal ? "fa-utensils" : "fa-barcode";
    const badgeClass = isMeal
      ? "bg-emerald-100 text-emerald-700"
      : "bg-blue-100 text-blue-700";
    const typeLabel = isMeal ? "Meal" : "Product";
    const time = new Date(item.loggedAt).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });

    return `
      <div class="flex items-center gap-3 p-3 bg-gray-50 rounded-xl group hover:bg-white hover:shadow-sm transition-all" data-log-id="${
        item.logId
      }">
        <img
          src="${item.image || ""}"
          alt="${item.name}"
          class="w-12 h-12 rounded-lg object-cover bg-gray-200 shrink-0"
          onerror="this.src='https://via.placeholder.com/48x48?text=?'"
        />
 <div class="flex-1 min-w-0">
  <div class="flex items-center gap-2 mb-1">
    <p class="font-semibold text-gray-900 text-sm truncate">
      ${item.name}
    </p>

    <span class="px-1.5 py-0.5 ${badgeClass} text-[10px] font-semibold rounded shrink-0">
      <i class="fa-solid ${icon} mr-0.5"></i>${typeLabel}
    </span>
  </div>

  <p class="text-[10px] text-gray-400">${time}</p>
</div>

<div class="flex items-center gap-5 mr-4">
  <div class="text-center">
    <p class="text-2xl font-bold text-emerald-600">
      ${item.calories || 0}
    </p>
    <p class="text-[10px] text-gray-400">kcal</p>
  </div>

  <span class="text-gray-500">
    <span class="font-semibold text-gray-700">
      ${item.protein || 0}g
    </span> P
  </span>

  <span class="text-gray-500">
    <span class="font-semibold text-amber-500">
      ${item.carbs || 0}g
    </span> C
  </span>

  <span class="text-gray-500">
    <span class="font-semibold text-purple-500">
      ${item.fat || 0}g
    </span> F
  </span>
</div>
        <button class="remove-log-item-btn opacity-0 group-hover:opacity-100 text-red-400 hover:text-red-600 px-2 transition-all shrink-0" data-log-id="${
          item.logId
        }">
          <i class="fa-solid fa-trash text-sm"></i>
        </button>
      </div>`;
  }
}

export class Notification {
  static async show(message, type = "success") {
    if (window.Swal) {
      window.Swal.fire({
        icon: type,
        title: type === "error" ? "Oops" : "Success",
        text: message,
        confirmButtonText: "OK",
        confirmButtonColor: "#10b981",
      });
    } else {
      console.log(`[NutriPlan] ${message}`);
    }
  }

  static error(msg) {
    Notification.show(msg, "error");
  }
  static info(msg) {
    Notification.show(msg, "info");
  }

  static async confirm(message, title = "Are you sure?") {
    if (!window.Swal) return window.confirm(message);
    const result = await window.Swal.fire({
      icon: "warning",
      title,
      text: message,
      showCancelButton: true,
      confirmButtonText: "Yes",
      cancelButtonText: "Cancel",
      confirmButtonColor: "#10b981",
    });
    return result.isConfirmed;
  }
}

export class EmptyState {
  constructor({ icon, title, subtitle, colSpan = 4 }) {
    this.icon = icon;
    this.title = title;
    this.subtitle = subtitle;
    this.colSpan = colSpan;
  }

  render() {
    return `
      <div class="empty-state col-span-${this.colSpan} text-center py-16 text-gray-500">
        <i class="fa-solid ${this.icon} text-5xl mb-4 text-gray-200"></i>
        <p class="font-semibold text-lg text-gray-400">${this.title}</p>
        <p class="text-sm text-gray-400 mt-1">${this.subtitle}</p>
      </div>`;
  }
}

// skeleton loading cards
export class LoadingSpinner {
  constructor(count = 8) {
    this.count = count;
  }

  render() {
    let html = "";
    for (let i = 0; i < this.count; i++) {
      html += `
      <div class="bg-white rounded-xl overflow-hidden shadow-sm">
        <div class="skeleton h-48 w-full"></div>
        <div class="p-4 space-y-3">
          <div class="skeleton h-4 rounded w-3/4"></div>
          <div class="skeleton h-3 rounded w-1/2"></div>
          <div class="skeleton h-3 rounded w-full"></div>
        </div>
      </div>`;
    }
    return html;
  }
}
