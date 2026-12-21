import json
import os
import httpx

UPSTASH_REDIS_REST_URL = os.environ["UPSTASH_REDIS_REST_URL"].rstrip("/")
UPSTASH_REDIS_REST_TOKEN = os.environ["UPSTASH_REDIS_REST_TOKEN"]
QUEUE_NAME = os.getenv("ORDER_QUEUE_NAME", "kantin_orders")


def enqueue_order(payload: dict):
    url = f"{UPSTASH_REDIS_REST_URL}/rpush/{QUEUE_NAME}"
    headers = {"Authorization": f"Bearer {UPSTASH_REDIS_REST_TOKEN}"}
    with httpx.Client(timeout=10.0) as client:
        res = client.post(url, headers=headers, json=[json.dumps(payload)])
        res.raise_for_status()
        return res.json()
