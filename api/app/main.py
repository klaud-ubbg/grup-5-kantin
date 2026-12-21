import os
import json
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from app.db import get_conn
from app.queue import enqueue_order

app = FastAPI(title="Kantin Online API")

origins = [
    "https://g5.cloud-projects.web.id",
    os.getenv("CORS_ORIGIN", ""),
]
origins = [o for o in origins if o]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins or ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class OrderItem(BaseModel):
    menu_id: int
    qty: int


class CreateOrderRequest(BaseModel):
    customer_name: str
    items: list[OrderItem]


@app.get("/health")
def health():
    return {"status": "ok", "service": "kantin-api"}


@app.get("/menu")
def get_menu():
    with get_conn() as conn:
        rows = conn.execute(
            "select id, name, price, is_available from menu_items where is_available = true order by id"
        ).fetchall()
    return {"items": rows}


@app.post("/orders")
def create_order(body: CreateOrderRequest):
    if not body.items:
        raise HTTPException(status_code=400, detail="Order items cannot be empty")

    items_json = json.dumps([item.model_dump() for item in body.items])
    with get_conn() as conn:
        row = conn.execute(
            """
            insert into orders (customer_name, items, status)
            values (%s, %s::jsonb, 'Received')
            returning id, customer_name, items, status, created_at
            """,
            (body.customer_name, items_json),
        ).fetchone()
        conn.commit()

    enqueue_order({"order_id": row["id"], "status": "Received"})
    return row


@app.get("/orders/{order_id}")
def get_order(order_id: int):
    with get_conn() as conn:
        row = conn.execute(
            "select id, customer_name, items, status, created_at from orders where id = %s",
            (order_id,),
        ).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Order not found")
    return row
