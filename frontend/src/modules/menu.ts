import { fetchMenus } from "../services/apiClient.ts";
import type { MenuCategory, MenuInfo } from "../types/index.ts";
import { MENU_CATEGORIES } from "./menuCategories.ts";

const menuListContainer = document.getElementById("step-1-menu") as HTMLDivElement;

// メニューのカテゴリを作成する関数
function renderCategory(category: MenuCategory): HTMLDivElement {
  const menuCategoryElement: HTMLDivElement = document.createElement("div");
  menuCategoryElement.className = "menu-category";
  menuCategoryElement.id = `menu-category-${category.id}`;

  const menuCategoryTitleElement: HTMLHeadingElement = document.createElement("h3");
  menuCategoryTitleElement.className = "category-title";

  const menuCategoryIconElement: HTMLImageElement = document.createElement("img");
  menuCategoryIconElement.src = category.icon;
  menuCategoryIconElement.className = "category-icon";
  menuCategoryIconElement.width = 30;
  menuCategoryIconElement.height = 30;

  menuCategoryTitleElement.appendChild(menuCategoryIconElement);
  menuCategoryTitleElement.appendChild(document.createTextNode(category.name));
  menuCategoryElement.appendChild(menuCategoryTitleElement);
  return menuCategoryElement;
}

// メニューのカードを作成する関数
function renderMenuCard(menu: MenuInfo, isFirstMenuCard: boolean): HTMLLabelElement {
  // --- menucard htmlを作成 ---
  const menuCardDiv: HTMLLabelElement = document.createElement("label");
  menuCardDiv.className = "menu-card";

  const menuRadioButton: HTMLInputElement = document.createElement("input");
  menuRadioButton.type = "radio";
  menuRadioButton.name = "menu";
  menuRadioButton.value = String(menu.id);
  // HTMLの仕様に合わせて、1つ目の項目にrequiredを付与
  menuRadioButton.required = isFirstMenuCard;

  const menuDetailsDiv: HTMLDivElement = document.createElement("div");
  menuDetailsDiv.className = "menu-details";

  const menuNameSpan: HTMLSpanElement = document.createElement("span");
  menuNameSpan.className = "menu-name";
  menuNameSpan.textContent = menu.name;

  const menuPriceSpan: HTMLSpanElement = document.createElement("span");
  menuPriceSpan.className = "menu-price";
  menuPriceSpan.textContent = `${menu.price.toLocaleString()}円`;

  menuDetailsDiv.appendChild(menuNameSpan);
  menuDetailsDiv.appendChild(menuPriceSpan);

  menuCardDiv.appendChild(menuRadioButton);
  menuCardDiv.appendChild(menuDetailsDiv);
  return menuCardDiv;
}

/**
 * サーバーからメニューを取得し、Step1にカテゴリごとのカードを描画する
 * メニューが1件もないカテゴリは表示しない
 * @returns 取得したメニュー。失敗した時は空配列
 */
export async function loadMenus(): Promise<MenuInfo[]> {
  let menus: MenuInfo[];
  try {
    menus = await fetchMenus();
  } catch (error: unknown) {
    console.error('メニューの取得に失敗しました', error);
    menuListContainer.innerHTML = '<p style="text-align: center; color: #991b1b;">メニューを読み込めませんでした。時間をおいて再度お試しください。</p>';
    return [];
  }

  menuListContainer.innerHTML = '';
  let isFirstMenuCard: boolean = true;
  MENU_CATEGORIES.forEach((category: MenuCategory) => {
    const categoryMenus: MenuInfo[] = menus.filter((menu: MenuInfo) => menu.category === category.id);
    if (categoryMenus.length === 0) return;

    const menuCategoryElement: HTMLDivElement = renderCategory(category);
    categoryMenus.forEach((menu: MenuInfo) => {
      menuCategoryElement.appendChild(renderMenuCard(menu, isFirstMenuCard));
      isFirstMenuCard = false;
    });
    menuListContainer.appendChild(menuCategoryElement);
  });
  return menus;
}
