from __future__ import annotations

import json


def test_shelves_empty_by_default(client):
    response = client.get("/api/shelves")
    assert response.status_code == 200
    assert response.json() == {"shelves": [], "placements": {}}


def test_create_update_reorder_place_and_delete_shelves(client, library):
    # สร้างชั้นชื่อไทย (auto id) + ชั้นระบุ id เอง
    r1 = client.post("/api/shelves", json={"name": "ผจญภัย"})
    assert r1.status_code == 201
    s1 = r1.json()["shelf"]
    assert s1["id"] == "shelf"
    assert s1["name"] == "ผจญภัย"
    assert s1["order"] == 1

    r2 = client.post("/api/shelves", json={"name": "นิยายสืบสวน", "id": "mystery"})
    assert r2.status_code == 201
    assert r2.json()["shelf"] == {"id": "mystery", "name": "นิยายสืบสวน", "order": 2}

    # ปฏิเสธ id "all" และชื่อ/id ซ้ำ
    assert client.post("/api/shelves", json={"name": "ทั้งหมด", "id": "all"}).status_code == 400
    assert client.post("/api/shelves", json={"name": "ผจญภัย"}).status_code == 409
    assert client.post("/api/shelves", json={"name": "อีกชื่อ", "id": "mystery"}).status_code == 409

    # แก้ชื่อชั้น + ตรวจ 404 / 409
    r_patch = client.patch("/api/shelves/mystery", json={"name": "สืบสวนสอบสวน"})
    assert r_patch.status_code == 200
    assert [s["name"] for s in r_patch.json()["shelves"]] == ["ผจญภัย", "สืบสวนสอบสวน"]
    assert client.patch("/api/shelves/missing", json={"name": "ไม่มี"}).status_code == 404
    assert client.patch("/api/shelves/mystery", json={"name": "ผจญภัย"}).status_code == 409

    # สลับลำดับ + ตรวจ 400 เมื่อ id ไม่ครบ
    assert client.put("/api/shelves/order", json={"ids": ["mystery"]}).status_code == 400
    r_order = client.put("/api/shelves/order", json={"ids": ["mystery", s1["id"]]})
    assert r_order.status_code == 200
    assert [(s["id"], s["order"]) for s in r_order.json()["shelves"]] == [
        ("mystery", 1),
        (s1["id"], 2),
    ]

    # วางหนังสือบนชั้น + ตรวจ 404 เรื่องไม่มี / 400 ชั้นไม่มี
    missing_book = client.put("/api/books/missing/shelves", json={"shelfIds": ["mystery"]})
    assert missing_book.status_code == 404
    assert client.put("/api/books/demo/shelves", json={"shelfIds": ["nope"]}).status_code == 400
    r_place = client.put(
        "/api/books/demo/shelves", json={"shelfIds": ["mystery", s1["id"], "mystery"]}
    )
    assert r_place.status_code == 200
    assert r_place.json()["placements"] == {"demo": ["mystery", s1["id"]]}

    # ลบชั้นแล้ว placements ที่อ้างถึงชั้นนั้นต้องหายไปด้วย
    r_del = client.delete("/api/shelves/mystery", headers={"content-type": "application/json"})
    assert r_del.status_code == 200
    assert r_del.json()["shelves"] == [{"id": s1["id"], "name": "ผจญภัย", "order": 1}]
    assert r_del.json()["placements"] == {"demo": [s1["id"]]}

    saved = json.loads((library / "shelves.json").read_text(encoding="utf-8"))
    assert saved == {
        "shelves": [{"id": s1["id"], "name": "ผจญภัย", "order": 1}],
        "placements": {"demo": [s1["id"]]},
    }
