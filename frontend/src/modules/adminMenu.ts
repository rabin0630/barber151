import { createMenu, deleteMenu, fetchMenus, updateMenu } from '../services/apiClient.ts';
import type { MenuCategory, MenuInfo, MenuRequest, MenuType } from '../types/index.ts';
import { MENU_CATEGORIES } from './menuCategories.ts';

const menuManagerContainer = document.getElementById('menu-manager') as HTMLDivElement;
const menuStatusMessage = document.getElementById('menu-status-message') as HTMLDivElement;
const reservationMenuSelect = document.getElementById('admin-menu-select') as HTMLSelectElement;
const contactMenuSelect = document.getElementById('contact-menu-select') as HTMLSelectElement;

/** 所要時間の選択肢の上限（営業時間 8:00〜20:00 に収まる時間） */
const MAX_DURATION_HOURS: number = 12;

// メニュー管理欄の上に、結果のメッセージを表示する
function showStatus(message: string, isError: boolean): void {
  menuStatusMessage.textContent = message;
  menuStatusMessage.style.display = 'block';
  menuStatusMessage.style.backgroundColor = isError ? '#fee2e2' : '#dcfce7';
  menuStatusMessage.style.color = isError ? '#991b1b' : '#166534';
}

// メニュー1件分の編集行を作る。menuを渡さなければ追加用の空の行になる
function renderMenuRow(category: MenuType, menu?: MenuInfo): HTMLFormElement {
  const form: HTMLFormElement = document.createElement('form');
  form.className = menu ? 'menu-row' : 'menu-row menu-row-new';

  const nameInput: HTMLInputElement = document.createElement('input');
  nameInput.type = 'text';
  nameInput.className = 'menu-row-name';
  nameInput.required = true;
  nameInput.maxLength = 50;
  nameInput.pattern = '.*\\S.*'; // 空白だけの名前は不可
  nameInput.placeholder = '新しいメニュー名';
  nameInput.setAttribute('aria-label', 'メニュー名');
  nameInput.value = menu?.name ?? '';

  const priceInput: HTMLInputElement = document.createElement('input');
  priceInput.type = 'number';
  priceInput.required = true;
  priceInput.min = '0';
  priceInput.step = '1';
  priceInput.placeholder = '料金';
  priceInput.setAttribute('aria-label', '料金（円）');
  priceInput.value = menu ? String(menu.price) : '';

  const durationSelect: HTMLSelectElement = document.createElement('select');
  durationSelect.setAttribute('aria-label', '所要時間（時間）');
  for (let hour: number = 1; hour <= MAX_DURATION_HOURS; hour++) {
    durationSelect.appendChild(new Option(`${hour}時間`, String(hour)));
  }
  durationSelect.value = String(menu?.duration ?? 1);

  const priceField: HTMLSpanElement = document.createElement('span');
  priceField.className = 'menu-row-field';
  priceField.append(priceInput, '円');

  const actions: HTMLDivElement = document.createElement('div');
  actions.className = 'menu-row-actions';

  const saveButton: HTMLButtonElement = document.createElement('button');
  saveButton.type = 'submit';
  saveButton.className = 'menu-save-btn';
  saveButton.textContent = menu ? '保存' : '追加';
  actions.appendChild(saveButton);

  const rowButtons: HTMLButtonElement[] = [saveButton];

  if (menu) {
    const deleteButton: HTMLButtonElement = document.createElement('button');
    deleteButton.type = 'button';
    deleteButton.className = 'menu-delete-btn';
    deleteButton.textContent = '削除';
    deleteButton.addEventListener('click', async () => {
      if (!confirm(`「${menu.name}」を削除しますか？\n予約画面に表示されなくなります（入っている予約はそのまま残ります）。`)) return;
      rowButtons.forEach((rowButton: HTMLButtonElement) => rowButton.disabled = true);
      try {
        await deleteMenu(menu.id);
        showStatus(`「${menu.name}」を削除しました。`, false);
        await loadMenuManager();
      } catch (error: unknown) {
        showStatus(error instanceof Error ? error.message : 'メニューの削除に失敗しました。', true);
        rowButtons.forEach((rowButton: HTMLButtonElement) => rowButton.disabled = false);
      }
    });
    actions.appendChild(deleteButton);
    rowButtons.push(deleteButton);
  }

  form.append(nameInput, priceField, durationSelect, actions);

  form.addEventListener('submit', async (submitEvent: SubmitEvent) => {
    submitEvent.preventDefault();
    const body: MenuRequest = {
      category,
      name: nameInput.value.trim(),
      price: Number(priceInput.value),
      duration: Number(durationSelect.value),
    };
    rowButtons.forEach((rowButton: HTMLButtonElement) => rowButton.disabled = true);
    try {
      if (menu) {
        await updateMenu(menu.id, body);
        showStatus(`「${body.name}」を保存しました。`, false);
      } else {
        await createMenu(body);
        showStatus(`「${body.name}」を追加しました。`, false);
      }
      await loadMenuManager();
    } catch (error: unknown) {
      showStatus(error instanceof Error ? error.message : 'メニューの保存に失敗しました。', true);
      rowButtons.forEach((rowButton: HTMLButtonElement) => rowButton.disabled = false);
    }
  });

  return form;
}

// 大きい項目ごとに、登録済みのメニューの編集行と追加用の行を描画する
function renderMenuManager(menus: MenuInfo[]): void {
  menuManagerContainer.innerHTML = '';

  MENU_CATEGORIES.forEach((category: MenuCategory) => {
    const section: HTMLDivElement = document.createElement('div');
    section.className = 'menu-admin-category';

    const title: HTMLHeadingElement = document.createElement('h3');
    title.className = 'category-title';
    const icon: HTMLImageElement = document.createElement('img');
    icon.src = category.icon;
    icon.className = 'category-icon';
    icon.width = 30;
    icon.height = 30;
    title.append(icon, category.name);
    section.appendChild(title);

    menus
      .filter((menu: MenuInfo) => menu.category === category.id)
      .forEach((menu: MenuInfo) => section.appendChild(renderMenuRow(category.id, menu)));
    section.appendChild(renderMenuRow(category.id));

    menuManagerContainer.appendChild(section);
  });
}

// メニューの選択肢を、大きい項目ごとにまとめて作り直す。placeholderを渡すと先頭に未選択の選択肢を置く
function renderMenuSelect(select: HTMLSelectElement, menus: MenuInfo[], placeholder?: string): void {
  select.innerHTML = '';
  if (placeholder) select.appendChild(new Option(placeholder, ''));

  MENU_CATEGORIES.forEach((category: MenuCategory) => {
    const categoryMenus: MenuInfo[] = menus.filter((menu: MenuInfo) => menu.category === category.id);
    if (categoryMenus.length === 0) return;

    const group: HTMLOptGroupElement = document.createElement('optgroup');
    group.label = category.name;
    categoryMenus.forEach((menu: MenuInfo) => {
      group.appendChild(new Option(`${menu.name} (${menu.price.toLocaleString()}円 / ${menu.duration}時間)`, String(menu.id)));
    });
    select.appendChild(group);
  });
}

/** サーバーからメニューを取得し、メニュー管理欄と、電話予約・連絡先モーダルのメニュー選択肢を描画する */
export async function loadMenuManager(): Promise<void> {
  try {
    const menus: MenuInfo[] = await fetchMenus();
    renderMenuManager(menus);
    renderMenuSelect(reservationMenuSelect, menus, '選択してください');
    renderMenuSelect(contactMenuSelect, menus);
  } catch (error: unknown) {
    console.error('メニューの取得に失敗しました', error);
    showStatus('メニューの取得に失敗しました。', true);
  }
}
