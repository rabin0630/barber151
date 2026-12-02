"""予約のAPIのリクエスト・レスポンスの型"""
from datetime import datetime, timezone

from pydantic import BaseModel, field_serializer


class UtcDatetimeModel(BaseModel):
    """DBのタイムゾーンなしの日時(UTC)を、末尾にZを付けて返すための土台

    Zを付けないと、ブラウザのnew Date()がその端末の時刻として読んでしまうため。
    """

    @field_serializer("*", when_used="json")
    def serialize_utc(self, field_value):
        if isinstance(field_value, datetime) and field_value.tzinfo is None:
            return field_value.replace(tzinfo=timezone.utc).isoformat().replace("+00:00", "Z")
        return field_value


class CreateReservationRequest(BaseModel):
    """POST /reservationsのリクエスト

    Attributes:
        name (str): お客様の名前
        instagram_id (str | None): InstagramのID
        phone_number (str | None): 電話番号
        menu_id (int): メニューID
        reservation_date (datetime): 開始日時。ISO8601形式(例: 2026-10-12T01:00:00.000Z)
    """
    name: str
    instagram_id: str | None = None
    phone_number: str | None = None
    menu_id: int
    reservation_date: datetime


class CreateReservationResponse(BaseModel):
    """POST /reservationsのレスポンス

    Attributes:
        message (str): 完了のメッセージ
    """
    message: str


class ChangeReservationMenuRequest(BaseModel):
    """PATCH /admin/reservations/{reservation_id}のリクエスト

    Attributes:
        menu_id (int): 新しいメニューID
    """
    menu_id: int


class ChangeReservationContactsRequest(BaseModel):
    """PATCH /admin/reservations/{reservation_id}/contactsのリクエスト。2つとも今の値を送る

    Attributes:
        instagram_id (str | None): 新しいInstagramのID。空なら消す
        phone_number (str | None): 新しい電話番号。空なら消す
    """
    instagram_id: str | None = None
    phone_number: str | None = None


class ChangeReservationNameRequest(BaseModel):
    """PATCH /admin/reservations/{reservation_id}/nameのリクエスト

    Attributes:
        customer_name (str): 新しいお客様の名前
    """
    customer_name: str


class ReservationSlot(UtcDatetimeModel):
    """GET /reservationsの1件分。だれでも見られるので、お客様の情報は入れない

    Attributes:
        start_datetime (datetime): 開始日時(UTC)
        end_datetime (datetime): 終了日時(UTC)
    """
    start_datetime: datetime
    end_datetime: datetime


class ReservationSlotsResponse(BaseModel):
    """GET /reservationsのレスポンス

    Attributes:
        reservations (list[ReservationSlot]): 確定済みの予約の時間帯
    """
    reservations: list[ReservationSlot]


class ReservationItem(UtcDatetimeModel):
    """GET /admin/reservationsの1件分

    Attributes:
        id (int): 予約ID。取り消しなどで予約を指定するのに使う
        start_datetime (datetime): 開始日時(UTC)
        end_datetime (datetime): 終了日時(UTC)
        menu_id (int): メニューID。メニューを変える時に、今のメニューを選んでおくのに使う
        menu_name (str): メニュー名
        customer_name (str): お客様の名前
        instagram_id (str | None): InstagramのID。管理画面でプロフィールへのリンクにする
        phone_number (str | None): 電話番号(数字11桁)。管理画面で電話をかけるリンクにする
    """
    id: int
    start_datetime: datetime
    end_datetime: datetime
    menu_id: int
    menu_name: str
    customer_name: str
    instagram_id: str | None
    phone_number: str | None


class ReservationsResponse(BaseModel):
    """GET /admin/reservationsのレスポンス

    Attributes:
        reservations (list[ReservationItem]): 確定済みの予約
    """
    reservations: list[ReservationItem]


class HistoryItem(UtcDatetimeModel):
    """GET /historyの1件分

    Attributes:
        created_at (datetime): 予約を作った日時(UTC)
        customer_name (str): お客様の名前
        start_datetime (datetime): 開始日時(UTC)
        menu_name (str): メニュー名
    """
    created_at: datetime
    customer_name: str
    start_datetime: datetime
    menu_name: str


class HistoryResponse(BaseModel):
    """GET /historyのレスポンス

    Attributes:
        history (list[HistoryItem]): 新しい順の予約
    """
    history: list[HistoryItem]
