// バックエンドAPIとの通信をまとめるモジュール
// 日時はすべてUTC（末尾Z付きのISO8601）でやり取りする

import type {
  ApiErrorResponse,
  CreateReservationRequest,
  HistoryItem,
  HistoryResponse,
  MenuInfo,
  MenuRequest,
  MenusResponse,
  ReservationItem,
  ReservationSlot,
  ReservationSlotsResponse,
  ReservationsResponse,
} from '../types/index.ts';

const API_BASE_URL: string = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000';

// 管理用のトークンを保存するsessionStorageのキー（タブを閉じると消える）
const ADMIN_TOKEN_KEY = 'barber151-admin-token';

// sessionStorageが使えない時に、このページの間だけトークンを持っておく
let memoryAdminToken: string = '';

// 保存した管理用のトークンを返す。なければ空文字
export function getAdminToken(): string {
  try {
    return sessionStorage.getItem(ADMIN_TOKEN_KEY) ?? memoryAdminToken;
  } catch {
    return memoryAdminToken;
  }
}

// 管理用のトークンを保存する。管理画面のモーダルで、正しいと確かめた後に呼ぶ
export function saveAdminToken(token: string): void {
  memoryAdminToken = token;
  try {
    sessionStorage.setItem(ADMIN_TOKEN_KEY, token);
  } catch {
    // 保存できなくても、このページの間はmemoryAdminTokenで使える
  }
}

// 管理用APIに付けるAuthorizationヘッダー
function adminHeaders(token: string = getAdminToken()): Record<string, string> {
  return { Authorization: `Bearer ${token}` };
}

// トークンが正しいか、管理用API(GET /history)を呼んで確かめる
// 正しければtrue、401ならfalse。それ以外の失敗はErrorを投げる
export async function verifyAdminToken(token: string): Promise<boolean> {
  const response: Response = await fetch(`${API_BASE_URL}/history`, { headers: adminHeaders(token) });
  if (response.status === 401) return false;
  if (!response.ok) await throwApiError(response, 'トークンの確認に失敗しました。');
  return true;
}

// 失敗したレスポンスから、APIが返したエラーメッセージ（detail）を取り出して投げる
// 401の時は保存したトークンを消し、再読み込みで入力し直せるようにする
async function throwApiError(response: Response, fallbackMessage: string): Promise<never> {
  const errorPayload: ApiErrorResponse | null = await response.json().catch(() => null);
  let detail: string = errorPayload && typeof errorPayload.detail === 'string' ? errorPayload.detail : fallbackMessage;
  if (response.status === 401) {
    memoryAdminToken = '';
    try {
      sessionStorage.removeItem(ADMIN_TOKEN_KEY);
    } catch {
      // 保存していなければ消すものもない
    }
    detail += 'ページを再読み込みして、入力し直してください。';
  }
  throw new Error(detail);
}

// 確定済みの予約の時間帯をすべて取得する（予約フォーム用。お客様の情報は含まない）
export async function fetchReservations(): Promise<ReservationSlot[]> {
  const response: Response = await fetch(`${API_BASE_URL}/reservations`);
  if (!response.ok) await throwApiError(response, '予約データの取得に失敗しました。');
  const payload: ReservationSlotsResponse = await response.json();
  return payload.reservations;
}

// 確定済みの予約を、お客様の名前つきですべて取得する（管理画面用）
export async function fetchAdminReservations(): Promise<ReservationItem[]> {
  const response: Response = await fetch(`${API_BASE_URL}/admin/reservations`, { headers: adminHeaders() });
  if (!response.ok) await throwApiError(response, '予約データの取得に失敗しました。');
  const payload: ReservationsResponse = await response.json();
  return payload.reservations;
}

// 予約のメニューを変える。終了時刻はメニューの所要時間に合わせてサーバーが決める（管理画面用）
export async function changeReservationMenu(reservationId: number, menuId: number): Promise<ReservationItem> {
  const response: Response = await fetch(`${API_BASE_URL}/admin/reservations/${reservationId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...adminHeaders() },
    body: JSON.stringify({ menu_id: menuId }),
  });
  if (!response.ok) await throwApiError(response, 'メニューの変更に失敗しました。');
  return response.json();
}

// 予約のお客様の名前を書き換える（管理画面用）
export async function changeReservationName(reservationId: number, customerName: string): Promise<ReservationItem> {
  const response: Response = await fetch(`${API_BASE_URL}/admin/reservations/${reservationId}/name`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...adminHeaders() },
    body: JSON.stringify({ customer_name: customerName }),
  });
  if (!response.ok) await throwApiError(response, '名前の保存に失敗しました。');
  return response.json();
}

// 予約の連絡先（InstagramのIDと電話番号）を書き換える。2つとも今の値を送る（管理画面用）
export async function changeReservationContacts(
  reservationId: number,
  contacts: { instagram_id: string | null; phone_number: string | null },
): Promise<ReservationItem> {
  const response: Response = await fetch(`${API_BASE_URL}/admin/reservations/${reservationId}/contacts`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...adminHeaders() },
    body: JSON.stringify(contacts),
  });
  if (!response.ok) await throwApiError(response, '連絡先の保存に失敗しました。');
  return response.json();
}

// 予約を取り消す（論理削除。管理画面用）
export async function cancelReservation(reservationId: number): Promise<void> {
  const response: Response = await fetch(`${API_BASE_URL}/admin/reservations/${reservationId}`, { method: 'DELETE', headers: adminHeaders() });
  if (!response.ok) await throwApiError(response, '予約の取り消しに失敗しました。');
}

// 新しく作られた順に予約履歴を取得する
export async function fetchHistory(): Promise<HistoryItem[]> {
  const response: Response = await fetch(`${API_BASE_URL}/history`, { headers: adminHeaders() });
  if (!response.ok) await throwApiError(response, '履歴データの取得に失敗しました。');
  const payload: HistoryResponse = await response.json();
  return payload.history;
}

// 予約を登録する。失敗した時はAPIのエラーメッセージ（なければfallbackMessage）でErrorを投げる
export async function createReservation(requestBody: CreateReservationRequest, fallbackMessage: string): Promise<void> {
  const response: Response = await fetch(`${API_BASE_URL}/reservations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(requestBody),
  });
  if (!response.ok) await throwApiError(response, fallbackMessage);
}

// 削除されていないメニューをすべて取得する
export async function fetchMenus(): Promise<MenuInfo[]> {
  const response: Response = await fetch(`${API_BASE_URL}/menus`);
  if (!response.ok) await throwApiError(response, 'メニューの取得に失敗しました。');
  const payload: MenusResponse = await response.json();
  return payload.menus;
}

// メニューを追加する
export async function createMenu(requestBody: MenuRequest): Promise<MenuInfo> {
  const response: Response = await fetch(`${API_BASE_URL}/menus`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...adminHeaders() },
    body: JSON.stringify(requestBody),
  });
  if (!response.ok) await throwApiError(response, 'メニューの追加に失敗しました。');
  return response.json();
}

// メニューを書き換える
export async function updateMenu(menuId: number, requestBody: MenuRequest): Promise<MenuInfo> {
  const response: Response = await fetch(`${API_BASE_URL}/menus/${menuId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...adminHeaders() },
    body: JSON.stringify(requestBody),
  });
  if (!response.ok) await throwApiError(response, 'メニューの保存に失敗しました。');
  return response.json();
}

// メニューを削除する
export async function deleteMenu(menuId: number): Promise<void> {
  const response: Response = await fetch(`${API_BASE_URL}/menus/${menuId}`, { method: 'DELETE', headers: adminHeaders() });
  if (!response.ok) await throwApiError(response, 'メニューの削除に失敗しました。');
}
