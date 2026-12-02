import * as inputs from "../modules/form.ts"
import { loadMenus } from "../modules/menu.ts"
import { setupReflectionButton } from "../modules/reflectionModal.ts"
import { createReservation, fetchReservations } from "../services/apiClient.ts"
import type { MenuInfo, Reservation, ReservationSlot, SlotStatus, Step } from "../types/index.ts"
// ==========================================
// 1. HTML DOM取得
// ==========================================

const formContainer = document.getElementById('form-container') as HTMLDivElement;
const form = document.getElementById('reservation-form') as HTMLFormElement;

const step1Menu = document.getElementById('step-1-menu') as HTMLDivElement;
const step2Date = document.getElementById('step-2-date') as HTMLDivElement;
const step3Confirm = document.getElementById('step-3-confirm') as HTMLDivElement;

const step2MenuName = document.getElementById('step2-menu-name') as HTMLSpanElement;
const step2MenuPrice = document.getElementById('step2-menu-price') as HTMLSpanElement;
const step2MenuDuration = document.getElementById('step2-menu-duration') as HTMLSpanElement;

const indicatorStep1 = document.getElementById('indicator-step1') as HTMLSpanElement;
const indicatorStep2 = document.getElementById('indicator-step2') as HTMLSpanElement;
const indicatorStep3 = document.getElementById('indicator-step3') as HTMLSpanElement;

const stickyFooter = document.getElementById('sticky-footer') as HTMLDivElement;
const footerBackButton = document.getElementById('footer-back-btn') as HTMLButtonElement;
const footerNextButton = document.getElementById('footer-next-btn') as HTMLButtonElement;

const prevScheduleButtons = document.querySelectorAll('.prev-schedule-btn') as NodeListOf<HTMLButtonElement>;
const dateJumpInput = document.getElementById('date-jump') as HTMLInputElement;
const nextScheduleButtons = document.querySelectorAll('.next-schedule-btn') as NodeListOf<HTMLButtonElement>;

const scheduleHeaderRow = document.getElementById('schedule-header') as HTMLTableRowElement;
const scheduleBody = document.getElementById('schedule-body') as HTMLTableSectionElement;

const summaryMenuText = document.getElementById('summary-menu') as HTMLSpanElement;
const summaryDatetimeText = document.getElementById('summary-datetime') as HTMLSpanElement;



const successContainer = document.getElementById('success-container') as HTMLDivElement;
const successDatetimeText = document.getElementById('success-datetime') as HTMLElement;
const backToHomeButton = document.getElementById('back-to-home-btn') as HTMLButtonElement;

// ==========================================
// 2. 定数
// ==========================================

/** 予約可能最大日である */
const latestBookableDate: Date = new Date();
latestBookableDate.setMonth(latestBookableDate.getMonth() + 2); // 2ヶ月先まで予約可能と設定

// ==========================================
// 3. 変数
// ==========================================
let currentStep: Step = 1;

/** サーバーから取得したメニューである。キーはメニューID（ラジオボタンのvalue） */
let menusById: Record<string, MenuInfo> = {};

// --- スケジュール表示の管理変数である ---
/** カレンダーに表示する最初の日である */
let currentStartDate: Date = new Date();
/** セルの表示日数である */
let visibleDayCount: number = (window.innerWidth <= 600) ? 5 : 7; // スマホは5日、PCは7日

/** 決定した予約の開始時間と終了時間を格納している配列である */
let existingReservations: Reservation[] = [];

// ==========================================
// 4. 関数
// ==========================================
/** --選択したメニューの値を取得する関数-- */
const getSelectedMenuId = (): string | null => {
  const selectedRadio = document.querySelector('input[name="menu"]:checked') as HTMLInputElement | null;
  return selectedRadio ? selectedRadio.value : null;
};

/** ---サーバーから予約情報を取得しカレンダーを描画する---
 * 1. 予約情報の開始時刻と終了時刻を配列に格納する
 * 2. スケジュールを描写するのである
*/
async function loadAndRenderSchedule(): Promise<void> {
  try {
    const reservations: ReservationSlot[] = await fetchReservations();
    existingReservations = reservations.map((slot: ReservationSlot): Reservation => ({
      start: new Date(slot.start_datetime),
      end: new Date(slot.end_datetime),
    }));
  } catch (error: unknown) {
    console.error('予約データの取得に失敗しました', error);
  }
  renderSchedule(currentStartDate);
}

/**
 * 必須項目が入力されているか確認し、次へ進むボタンを無効化/有効化する関数である
 */
const updateNextButtonEnabled = (): void => {
  let isEnabled: boolean = false;
  if (currentStep === 1) {
    const selectedMenuId: string | null = getSelectedMenuId();
    isEnabled = !!selectedMenuId;
  } else if (currentStep === 2) {
    const selectedDatetimeIso: string = (document.getElementById('selected-datetime') as HTMLInputElement).value;
    isEnabled = !!selectedDatetimeIso;
  } else if (currentStep === 3) {
    const isNameFilled: boolean = inputs.name.value.trim() !== '';
    const isInstagramFilled: boolean = inputs.instagram.value.trim() !== '';
    const isPhoneFilled: boolean = inputs.phone.value.trim() !== '';
    // 入力欄のpatternに合わない時も進めない
    isEnabled = isNameFilled && (isInstagramFilled || isPhoneFilled) && form.checkValidity();
  }
  footerNextButton.disabled = !isEnabled;
};

/**
 * 選択したメニューを選択内容欄に表示する関数である
 * 1. 選択したメニューの表示
 * 2. 選択した予約日付の表示、時間計算
 */
const updateSummary = (): void => {
  /** ---1. 選択したメニューの表示--- */
  const selectedMenuId: string | null = getSelectedMenuId();

  if (selectedMenuId && menusById[selectedMenuId]) {
    const menuInfo: MenuInfo = menusById[selectedMenuId];
    summaryMenuText.textContent = `${menuInfo.name} (${menuInfo.price.toLocaleString()}円)`;
  } else {
    summaryMenuText.textContent = '未選択';
  }

  /** --2. 選択した予約日付の表示、時間計算 */
  const datetimeInput = document.getElementById('selected-datetime') as HTMLInputElement;
  const selectedDatetimeIso: string = datetimeInput.value;
  if (selectedDatetimeIso && selectedMenuId && menusById[selectedMenuId]) {
    const selectedDatetime: Date = new Date(selectedDatetimeIso);
    const dayOfWeek: string = ['日', '月', '火', '水', '木', '金', '土'][selectedDatetime.getDay()];
    // 所要時間がある場合は終了時間を計算して表示。
    const endHour: number = selectedDatetime.getHours() + menusById[selectedMenuId].duration;
    const datetimeText: string = `${selectedDatetime.getMonth() + 1}月${selectedDatetime.getDate()}日(${dayOfWeek}) ${selectedDatetime.getHours()}:00~${endHour}:00`;
    summaryDatetimeText.textContent = datetimeText;
  } else {
    summaryDatetimeText.textContent = '未選択';
  }
};

/**スケジュールを描写する関数である
 * 第一引数にはスケジュール開始日を渡すのである
 */
function renderSchedule(startDate: Date): void {

  if (dateJumpInput) {
    const startStr: string = `${startDate.getFullYear()}-${String(startDate.getMonth() + 1).padStart(2, '0')}-${String(startDate.getDate()).padStart(2, '0')}`;
    dateJumpInput.value = startStr;
  }

  const headerMonthRow = document.getElementById('schedule-header-month') as HTMLTableRowElement;
  headerMonthRow.innerHTML = '';
  scheduleHeaderRow.innerHTML = '';


  const cornerHeaderCell: HTMLTableCellElement = document.createElement('th');
  cornerHeaderCell.rowSpan = 2;
  cornerHeaderCell.textContent = '日時';
  headerMonthRow.appendChild(cornerHeaderCell);

  scheduleBody.innerHTML = '';

  const visibleDates: Date[] = [];
  let currentMonthStr: string = "";
  let currentMonthTh: HTMLTableCellElement | null = null;
  let colspanCount: number = 0;

  /** ---2.セルのレンダリング--- */
  for (let dayOffset: number = 0; dayOffset < visibleDayCount; dayOffset++) {

    const dayDate: Date = new Date(startDate);
    dayDate.setDate(startDate.getDate() + dayOffset);

    const dayOfWeek: string = ['日', '月', '火', '水', '木', '金', '土'][dayDate.getDay()];
    const monthStr: string = `${dayDate.getFullYear()}年${dayDate.getMonth() + 1}月`;
    visibleDates.push(dayDate);


    if (monthStr !== currentMonthStr) {
      currentMonthTh = document.createElement('th');
      currentMonthTh.className = 'th-year-month';
      currentMonthTh.textContent = monthStr;
      headerMonthRow.appendChild(currentMonthTh);
      currentMonthStr = monthStr;
      colspanCount = 1;
    } else {
      colspanCount++;
      if (currentMonthTh) currentMonthTh.colSpan = colspanCount;
    }


    const dayHeaderCell: HTMLTableCellElement = document.createElement('th');

    if (dayDate.getDay() === 1 || dayDate.getDay() === 2) {
      dayHeaderCell.classList.add('holiday-text');
    }

    dayHeaderCell.innerHTML = `<div class="th-date-num">${dayDate.getDate()}</div><div class="th-dayDate-of-week">${dayOfWeek}</div>`;
    scheduleHeaderRow.appendChild(dayHeaderCell);
  }

  /** ---1. 関数作成の準備--- */

  const now: Date = new Date();


  const selectedMenuId: string | null = getSelectedMenuId();
  let duration: number = 1; // 未選択またはデフォルトは1時間
  if (selectedMenuId && menusById[selectedMenuId]) {
    duration = menusById[selectedMenuId].duration;
  }

  /** ---2. セルのレンダリング--- */
  // 1枠単体が空いているか判定する関数
  const getSlotStatus = (date: Date, startHour: number): SlotStatus => {
    const day: number = date.getDay();
    const slotStart: Date = new Date(date);
    slotStart.setHours(startHour, 0, 0, 0);
    const slotEnd: Date = new Date(date);
    slotEnd.setHours(startHour + 1, 0, 0, 0); // 1枠は1時間

    // 月曜日と火曜日は定休日、それと現在時刻より前の時間は予約不可
    if (day === 1 || day === 2 || slotStart < now) return 'unavailable';

    // その時間自体に予約が入っているか
    for (const existingReservation of existingReservations) {
      if (existingReservation.start < slotEnd && existingReservation.end > slotStart) {
        return 'booked'; // 確実に他人の予約が入っている
      }
    }
    return 'available';
  };


  for (let hour: number = 8; hour <= 19; hour++) {
    // セルを作成しそこに時間を表示する（8:00から19:00まで）
    const hourRow: HTMLTableRowElement = document.createElement('tr');
    const hourLabelCell: HTMLTableCellElement = document.createElement('td');
    hourLabelCell.textContent = `${hour}:00`;
    hourRow.appendChild(hourLabelCell);

    visibleDates.forEach((date: Date) => {
      /** --1. セルの作成-- */
      // セルを作成する
      const slotCell: HTMLTableCellElement = document.createElement('td');
      // 判定用の日時オブジェクトを作成（その日の該当時間）
      const slotTime: Date = new Date(date);
      slotTime.setHours(hour, 0, 0, 0);

      /** --2.状態表示-- */
      const status: SlotStatus = getSlotStatus(date, hour);
      if (status === 'unavailable') {
        slotCell.textContent = '-';
        slotCell.className = 'holiday';
      } else if (status === 'booked') {
        slotCell.textContent = '❌';
        slotCell.className = 'holiday';
      } else {
        const slotButton: HTMLButtonElement = document.createElement('button');
        slotButton.type = 'button';
        slotButton.textContent = '○';
        slotButton.className = 'time-slot-btn';
        slotButton.dataset.datetime = slotTime.toISOString();

        // カレンダー切り替え時などに、選択済みの時間ならスタイルを復元
        const currentSelectedDatetimeIso: string = (document.getElementById('selected-datetime') as HTMLInputElement).value;
        if (currentSelectedDatetimeIso) {
          for (let hourOffset: number = 0; hourOffset < duration; hourOffset++) {
            const selectedCoveredTime: Date = new Date(currentSelectedDatetimeIso);
            selectedCoveredTime.setHours(selectedCoveredTime.getHours() + hourOffset);
            if (selectedCoveredTime.getTime() === slotTime.getTime()) {
              slotButton.classList.add('selected');
            }
          }
        }
        // ボタンを押した時、メニューが選択されてない場合のエラー表示
        slotButton.onclick = () => {
          if (!getSelectedMenuId()) {
            return;
          }

          // 所要時間分の連続した空きがあるかチェック
          let isSlotBookable: boolean = true;
          for (let hourOffset: number = 0; hourOffset < duration; hourOffset++) {
            const checkHour: number = hour + hourOffset;
            if (checkHour > 19) {
              isSlotBookable = false;
              break;
            }
            if (getSlotStatus(date, checkHour) !== 'available') {
              isSlotBookable = false;
              break;
            }
          }

          if (!isSlotBookable) {
            return;
          }


          document.querySelectorAll<HTMLButtonElement>('.time-slot-btn').forEach((button: HTMLButtonElement) => button.classList.remove('selected'));

          // 所要時間分だけボタンを青く（選択状態に）する
          for (let hourOffset: number = 0; hourOffset < duration; hourOffset++) {
            const coveredSlotTime: Date = new Date(slotTime);
            coveredSlotTime.setHours(coveredSlotTime.getHours() + hourOffset);
            const coveredSlotButton: HTMLButtonElement | null = document.querySelector<HTMLButtonElement>(`.time-slot-btn[data-datetime="${coveredSlotTime.toISOString()}"]`);
            if (coveredSlotButton) {
              coveredSlotButton.classList.add('selected');
            }
          }

          (document.getElementById('selected-datetime') as HTMLInputElement).value = slotTime.toISOString();
          updateSummary();
          updateNextButtonEnabled();
        };
        slotCell.appendChild(slotButton);
      }
      hourRow.appendChild(slotCell);
    });
    scheduleBody.appendChild(hourRow);
  }

  // スケジュール描画後にヘッダー位置を再計算
  requestAnimationFrame(() => updateStickyHeaderOffset());
}

// スクロール追従時のオフセット計算処理
function updateStickyHeaderOffset(): void {
  const stepIndicator = document.querySelector('.step-indicator') as HTMLElement | null;
  const menuInfo = document.querySelector('#selected-menu-info') as HTMLElement | null;
  const monthRow = document.getElementById('schedule-header-month') as HTMLTableRowElement | null;

  let indicatorHeight: number = 0;

  if (stepIndicator) {
    indicatorHeight = stepIndicator.getBoundingClientRect().height;
  }

  // メニュー表示エリアの追従位置をステップインジケーターの高さにぴったり合わせる
  document.documentElement.style.setProperty('--sticky-menu-top', `${indicatorHeight}px`);

  // 上段ヘッダー（年月）の高さを取得（未描画時はデフォルト28px）
  let monthRowHeight: number = 28;
  if (monthRow) {
    const rectHeight: number = monthRow.getBoundingClientRect().height;
    if (rectHeight > 0) {
      monthRowHeight = rectHeight;
    }
  }

  const isMobile: boolean = window.innerWidth <= 600;
  if (!isMobile) {
    // デスクトップでは表自体が独立してスクロールするため、ヘッダー位置は0
    document.documentElement.style.setProperty('--sticky-table-header-month-top', '0px');
    document.documentElement.style.setProperty('--sticky-table-header-date-top', `${monthRowHeight}px`);
    return;
  }

  let offset: number = indicatorHeight;
  // Step2が表示されている場合のみメニュー表示エリアの高さを含める
  if (menuInfo && menuInfo.offsetParent !== null) {
    offset += menuInfo.getBoundingClientRect().height;
  }

  document.documentElement.style.setProperty('--sticky-table-header-month-top', `${offset}px`);
  document.documentElement.style.setProperty('--sticky-table-header-date-top', `${offset + monthRowHeight}px`);
}

// ==========================================
// 5. イベントリスナー
// ==========================================

// ステップ遷移ロジック
footerNextButton.addEventListener('click', () => {
  if (currentStep === 1) {
    const selectedMenuId: string | null = getSelectedMenuId();
    if (!selectedMenuId || !menusById[selectedMenuId]) {
      return;
    }

    const menuInfo: MenuInfo = menusById[selectedMenuId];
    step2MenuName.textContent = menuInfo.name;
    step2MenuPrice.textContent = menuInfo.price.toLocaleString();
    step2MenuDuration.textContent = menuInfo.duration.toString();


    step1Menu.classList.remove('active');
    step2Date.classList.add('active');

    indicatorStep1.classList.remove('active');
    indicatorStep2.classList.add('active');

    footerNextButton.textContent = '内容確認へ';
    footerBackButton.style.visibility = 'visible'; // 戻るボタンを表示
    currentStep = 2;
    renderSchedule(currentStartDate);
    updateNextButtonEnabled();

    // Step2が表示された直後にオフセットを再計算
    requestAnimationFrame(() => updateStickyHeaderOffset());
  } else if (currentStep === 2) {
    const selectedDatetimeIso: string = (document.getElementById('selected-datetime') as HTMLInputElement).value;
    if (!selectedDatetimeIso) {
      return;
    }

    step2Date.classList.remove('active');
    step3Confirm.classList.add('active');

    indicatorStep2.classList.remove('active');
    indicatorStep3.classList.add('active');

    footerNextButton.textContent = '予約を確定する';
    currentStep = 3;
    updateSummary();
    updateNextButtonEnabled();
  } else if (currentStep === 3) {
    const submitButton = document.getElementById('submit-button') as HTMLButtonElement;
    submitButton.click();
  }
});

// フッターの戻るボタン（←）の制御
footerBackButton.addEventListener('click', () => {
  if (currentStep === 2) {
    step2Date.classList.remove('active');
    step1Menu.classList.add('active');

    indicatorStep2.classList.remove('active');
    indicatorStep1.classList.add('active');

    footerNextButton.textContent = '日時確認へ';
    footerBackButton.style.visibility = 'hidden'; // Step1では戻るボタンを非表示
    currentStep = 1;

    updateStickyHeaderOffset();
    updateNextButtonEnabled();
  } else if (currentStep === 3) {
    step3Confirm.classList.remove('active');
    step2Date.classList.add('active');

    indicatorStep3.classList.remove('active');
    indicatorStep2.classList.add('active');

    footerNextButton.textContent = '内容確認へ';
    // 戻るボタンは表示のまま
    currentStep = 2;

    updateStickyHeaderOffset();
    updateNextButtonEnabled();
  }
});

// 画面リサイズ時に表示日数を更新する
window.addEventListener('resize', () => {
  const newVisibleDayCount: number = window.innerWidth <= 600 ? 5 : 7;
  if (newVisibleDayCount !== visibleDayCount) {
    visibleDayCount = newVisibleDayCount;
    renderSchedule(currentStartDate);
  }

  updateStickyHeaderOffset();
});

// 日付ジャンプの初期設定
if (dateJumpInput) {
  // --- 1. カレンダーの選択可能範囲の設定 ---
  const today: Date = new Date();
  const todayStr: string = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  dateJumpInput.min = todayStr;
  const maxStr: string = `${latestBookableDate.getFullYear()}-${String(latestBookableDate.getMonth() + 1).padStart(2, '0')}-${String(latestBookableDate.getDate()).padStart(2, '0')}`;
  dateJumpInput.max = maxStr;

  // --- 2. イベントリスナーの登録 ---
  dateJumpInput.addEventListener('change', (event: Event) => {
    const target = event.target as HTMLInputElement;
    if (target.value) {
      currentStartDate = new Date(target.value);
      loadAndRenderSchedule();
    }
  });
}

// メニュー変更時にサマリーとスケジュールを更新
// ラジオボタンはメニュー取得後に描画されるため、Step1全体で変更を受け取る
step1Menu.addEventListener('change', (event: Event) => {
  const target = event.target as HTMLInputElement;
  if (target.name !== 'menu') return;
  (document.getElementById('selected-datetime') as HTMLInputElement).value = ''; // 必要な枠数が変わるため選択日時をリセット
  updateSummary();
  renderSchedule(currentStartDate);
  updateNextButtonEnabled();
});

[inputs.name, inputs.instagram, inputs.phone].forEach((input: HTMLInputElement) => {
  input.addEventListener('input', updateNextButtonEnabled);
});

// 矢印ボタンのイベントリスナー
nextScheduleButtons.forEach((button: HTMLButtonElement) => {
  button.addEventListener('click', () => {
    currentStartDate.setDate(currentStartDate.getDate() + visibleDayCount);
    renderSchedule(currentStartDate);
  });
});

prevScheduleButtons.forEach((button: HTMLButtonElement) => {
  button.addEventListener('click', () => {
    currentStartDate.setDate(currentStartDate.getDate() - visibleDayCount);
    const today: Date = new Date();
    today.setHours(0, 0, 0, 0);
    // 今日より過去には戻れないように制限
    if (currentStartDate < today) {
      currentStartDate = new Date(today);
    }
    renderSchedule(currentStartDate);
  });
});

form.addEventListener('submit', async (submitEvent: SubmitEvent) => {
  submitEvent.preventDefault();
  const customerName: string = inputs.name.value;
  const instagramId: string = inputs.instagram.value;
  const phoneNumber: string = inputs.phone.value;
  const menuId: number = Number(getSelectedMenuId());
  const reservationDatetimeIso: string = (document.getElementById('selected-datetime') as HTMLInputElement).value;

  if (!instagramId.trim() && !phoneNumber.trim()) {
    return;
  }

  if (!reservationDatetimeIso) {
    return;
  }

  try {
    await createReservation({
      name: customerName,
      instagram_id: instagramId,
      phone_number: phoneNumber,
      menu_id: menuId,
      reservation_date: reservationDatetimeIso
    }, '予約に失敗しました。');

    // 予約完了画面への切り替え
    const selectedDatetimeStr: string | null = summaryDatetimeText.textContent; // 例: "4/30(火) 10:00 〜 11:00"
    formContainer.style.display = 'none';
    successContainer.style.display = 'block';
    successDatetimeText.textContent = selectedDatetimeStr || '';
    stickyFooter.style.display = 'none';

    form.reset();
    (document.getElementById('selected-datetime') as HTMLInputElement).value = '';
    footerNextButton.textContent = '日時確認へ';
    currentStep = 1;
    indicatorStep3.classList.remove('active');
    indicatorStep1.classList.add('active');
    step3Confirm.classList.remove('active');
    step1Menu.classList.add('active');


    updateSummary();
    currentStartDate = new Date(); // 予約完了後は今日の日付に戻す
    loadAndRenderSchedule(); // サーバーから最新の予約状況を再取得
  } catch (error: unknown) {
    // 送信失敗時の処理
    alert((error instanceof Error && error.message) || 'サーバーエラーが発生しました。再度お試しください。');
  }
});

// ホームに戻るボタン
backToHomeButton.addEventListener('click', () => {
  successContainer.style.display = 'none';
  formContainer.style.display = 'block';
  stickyFooter.style.display = 'flex';

  // 初期状態を明示
  currentStep = 1;
  footerBackButton.style.visibility = 'hidden'; // Step1では戻るボタンを非表示
  indicatorStep1.classList.add('active');
  indicatorStep2.classList.remove('active');
  indicatorStep3.classList.remove('active');
  form.reset();

  // 画面の初期状態をリセット
  step1Menu.classList.add('active');
  step2Date.classList.remove('active');
  step3Confirm.classList.remove('active');
  updateStickyHeaderOffset();
  updateNextButtonEnabled();
});

// フッターの「工夫したこと」ボタン
setupReflectionButton(document.getElementById('reflection-btn'));

document.addEventListener('DOMContentLoaded', () => {
  updateStickyHeaderOffset();
  updateNextButtonEnabled(); // 初期ロード時の状態をセット
});

// 初期表示としてメニューとスケジュールを生成
loadMenus().then((menus: MenuInfo[]) => {
  menusById = Object.fromEntries(menus.map((menu: MenuInfo) => [String(menu.id), menu]));
  updateNextButtonEnabled();
});
loadAndRenderSchedule();
