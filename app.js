from flask import Flask, render_template, request, jsonify

app = Flask(__name__)

# รายการสินค้าฝั่ง Server เพื่อตรวจสอบราคาจริง
PRODUCTS = {
    "butter_cake": {"name": "เค้กเนยสดปีใหม่", "price": 250},
    "butter_cookies": {"name": "คุกกี้เนยสดกล่องของขวัญ", "price": 180},
    "brownie_set": {"name": "บราวนี่ฟัดจ์เซ็ต 6 ชิ้น", "price": 220},
    "fruit_cake": {"name": "ฟรุตเค้กมินิพรีเมียม", "price": 150},
}

@app.route("/")
def index():
    return render_template("index.html")

@app.post("/api/order")
def create_order():
    data = request.get_json() or {}
    items = data.get("items", [])
    customer_name = data.get("customer_name", "").strip()

    if not customer_name:
        return jsonify({"error": "กรุณากรอกชื่อผู้สั่งจอง"}), 400
    if not items:
        return jsonify({"error": "กรุณาเลือกสินค้าอย่างน้อย 1 รายการ"}), 400

    subtotal = 0
    total_qty = 0

    for item in items:
        pid = item.get("id")
        qty = item.get("qty", 0)
        if not isinstance(qty, int) or qty <= 0:
            return jsonify({"error": "จำนวนสินค้าต้องมากกว่า 0"}), 400
        if pid in PRODUCTS:
            subtotal += PRODUCTS[pid]["price"] * qty
            total_qty += qty

    # Conditional Logic คำนวณส่วนลด
    discount = 0
    discount_label = "ไม่มีส่วนลด"
    if subtotal >= 500:
        discount = round(subtotal * 0.10, 2)
        discount_label = "ส่วนลดเทศกาล 10% (ยอดครบ 500 บาท)"
    elif total_qty >= 5:
        discount = round(subtotal * 0.05, 2)
        discount_label = "ส่วนลดซื้อครบ 5 ชิ้น 5%"

    net_total = subtotal - discount

    return jsonify({
        "status": "success",
        "customer_name": customer_name,
        "subtotal": subtotal,
        "discount": discount,
        "discount_label": discount_label,
        "net_total": net_total
    })
