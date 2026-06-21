import sys
import requests

BASE_URL = "http://127.0.0.1:8001"

def login(phone, pin="1234"):
    url = f"{BASE_URL}/api/v1/auth/login"
    payload = {"phone": phone, "pin": pin}
    res = requests.post(url, json=payload)
    if res.status_code != 200:
        print(f"Failed to login with phone {phone}. Status: {res.status_code}, Response: {res.text}")
        sys.exit(1)
    data = res.json()
    print(f"Successfully logged in as {phone} (Role: {data['role']})")
    return data["access_token"]

def main():
    print("=== STARTING INTEGRATION TESTS ===")
    
    # 1. Log in as Farmer 1 (+250780000001)
    farmer_phone = "+250780000001"
    farmer_token = login(farmer_phone)
    farmer_headers = {"Authorization": f"Bearer {farmer_token}"}
    
    # 2. Get Farmer 1 profile and check assigned officer
    res = requests.get(f"{BASE_URL}/api/v1/farmers/profile", headers=farmer_headers)
    assert res.status_code == 200, f"Failed to get profile: {res.text}"
    profile = res.json()
    officer = profile.get("assigned_officer")
    print(f"Farmer Profile loaded: {profile['full_name']} in {profile['district']}. Assigned Officer: {officer}")
    assert officer is not None, "Assigned officer should not be None"
    
    officer_phone = officer["phone"]
    print(f"Dynamically resolved assigned officer phone: {officer_phone}")
    
    # 3. Create a meeting request as Farmer 1
    meeting_payload = {
        "meeting_at": "2026-06-12T10:00:00Z",
        "purpose": "Need advice on pest control for Irish Potatoes"
    }
    res = requests.post(f"{BASE_URL}/api/v1/farmers/meetings", json=meeting_payload, headers=farmer_headers)
    assert res.status_code == 200, f"Failed to request meeting: {res.text}"
    meeting = res.json()
    meeting_id = meeting["id"]
    print(f"Requested meeting successfully. Meeting ID: {meeting_id}, Status: {meeting['status']}")
    assert meeting["status"] == "pending", "Meeting status should be pending initially"
    
    # 4. List meetings as Farmer 1
    res = requests.get(f"{BASE_URL}/api/v1/farmers/meetings", headers=farmer_headers)
    assert res.status_code == 200, f"Failed to list meetings: {res.text}"
    meetings = res.json()
    assert any(m["id"] == meeting_id for m in meetings), "Requested meeting should be in farmer's meeting list"
    
    # 5. Log in as the assigned officer
    officer_token = login(officer_phone)
    officer_headers = {"Authorization": f"Bearer {officer_token}"}
    
    # 6. List meetings as Officer and find our pending request
    res = requests.get(f"{BASE_URL}/api/v1/officer/meetings", headers=officer_headers)
    assert res.status_code == 200, f"Failed to list officer meetings: {res.text}"
    off_meetings = res.json()
    our_meeting = next((m for m in off_meetings if m["id"] == meeting_id), None)
    assert our_meeting is not None, "Officer should see the pending meeting request"
    print(f"Officer found meeting request: {our_meeting['purpose']}, Status: {our_meeting['status']}")
    
    # 7. Approve & Reschedule the meeting request to a different time
    new_meeting_at = "2026-06-12T11:30:00Z"
    approve_payload = {
        "meeting_at": new_meeting_at,
        "status": "approved"
    }
    res = requests.put(f"{BASE_URL}/api/v1/officer/meetings/{meeting_id}/approve", json=approve_payload, headers=officer_headers)
    assert res.status_code == 200, f"Failed to approve/reschedule meeting: {res.text}"
    updated_meeting = res.json()
    print(f"Officer approved/rescheduled meeting. Status: {updated_meeting['status']}, Time: {updated_meeting['meeting_at']}")
    assert updated_meeting["status"] == "approved", "Status should be approved"
    assert "2026-06-12T11:30" in updated_meeting["meeting_at"], "Meeting time should be updated to 11:30"
    
    # 8. Verify Farmer 1 sees the updated approved meeting
    res = requests.get(f"{BASE_URL}/api/v1/farmers/meetings", headers=farmer_headers)
    assert res.status_code == 200, f"Failed to check meetings: {res.text}"
    farmer_meetings = res.json()
    our_meeting_farmer = next((m for m in farmer_meetings if m["id"] == meeting_id), None)
    assert our_meeting_farmer is not None, "Farmer should see the meeting"
    print(f"Farmer retrieved approved meeting. Status: {our_meeting_farmer['status']}, Time: {our_meeting_farmer['meeting_at']}")
    assert our_meeting_farmer["status"] == "approved", "Farmer meeting should be approved"
    assert "2026-06-12T11:30" in our_meeting_farmer["meeting_at"], "Farmer should see the rescheduled time"
    
    # 9. Test Dealer flow
    # Get dealer list for farmer's district
    res = requests.get(f"{BASE_URL}/api/v1/market/dealers?district={profile['district']}", headers=farmer_headers)
    assert res.status_code == 200, f"Failed to list dealers: {res.text}"
    dealers = res.json()
    assert len(dealers) > 0, f"No dealers found in district {profile['district']}"
    
    # Select the first dealer
    target_dealer = dealers[0]
    dealer_id = target_dealer["id"]
    dealer_phone = target_dealer["phone"]
    print(f"Selected Dealer: {target_dealer['name']} (ID: {dealer_id}, Phone: {dealer_phone})")
    
    # Generate recommendations history to order from
    res = requests.get(f"{BASE_URL}/api/v1/farmers/recommendations", headers=farmer_headers)
    assert res.status_code == 200, f"Failed to list recommendations: {res.text}"
    recs = res.json()
    assert len(recs) > 0, "No recommendations found to generate order"
    target_rec = recs[0]
    print(f"Using recommendation #{target_rec['id']} ({target_rec['crop_type']}, {target_rec['season']}) for order placement.")
    
    # Log in as the selected dealer to seed stock first
    dealer_token = login(dealer_phone)
    dealer_headers = {"Authorization": f"Bearer {dealer_token}"}
    
    # Update/seed dealer stock
    stock_payload = {
        "input_name": target_rec["fertilizer_type"],
        "quantity_available": 1000.0,
        "unit": "kg"
    }
    res = requests.put(f"{BASE_URL}/api/v1/dealer/stock", json=stock_payload, headers=dealer_headers)
    assert res.status_code == 200, f"Failed to update stock: {res.text}"
    print(f"Initialized stock for {target_rec['fertilizer_type']} at 1000 kg.")
    
    # Place a split order as the farmer, specifying the selected dealer for fertilizer
    split_payload = {
        "recommendation_id": target_rec["id"],
        "fertilizer_dealer_id": dealer_id,
        "seed_dealer_id": None,
        "pesticide_dealer_id": None
    }
    res = requests.post(f"{BASE_URL}/api/v1/market/order/split", json=split_payload, headers=farmer_headers)
    assert res.status_code == 200, f"Failed to place split order: {res.text}"
    orders = res.json()
    assert len(orders) > 0, "Order list should not be empty"
    order = orders[0]
    order_id = order["order_id"]
    print(f"Split order placed by farmer. Order ID: {order_id}, Dealer ID: {order['dealer']['id']}, Status: {order['status']}")
    assert order["status"] == "pending", "Order should be pending initially"
    
    # Dealer fetches orders and finds this order
    res = requests.get(f"{BASE_URL}/api/v1/dealer/orders", headers=dealer_headers)
    assert res.status_code == 200, f"Failed to get dealer orders: {res.text}"
    dealer_orders = res.json()
    our_order_dealer = next((o for o in dealer_orders if o["id"] == order_id), None)
    assert our_order_dealer is not None, "Dealer should see the pending order"
    print(f"Dealer found order #{order_id} from farmer: {our_order_dealer['farmer_name']}, status: {our_order_dealer['status']}")
    
    # Dealer confirms the order status to 'confirmed'
    res = requests.put(f"{BASE_URL}/api/v1/dealer/orders/{order_id}/status", json={"status": "confirmed"}, headers=dealer_headers)
    assert res.status_code == 200, f"Failed to confirm order: {res.text}"
    confirmed_order = res.json()
    assert confirmed_order["status"] == "confirmed"
    print(f"Dealer confirmed order. Status: {confirmed_order['status']}")
    
    # Farmer confirms receipt of inputs (fulfilled)
    res = requests.post(f"{BASE_URL}/api/v1/market/orders/{order_id}/receive", headers=farmer_headers)
    assert res.status_code == 200, f"Failed to confirm receipt: {res.text}"
    received_order = res.json()
    assert received_order["status"] == "fulfilled"
    print(f"Farmer confirmed receipt. Order status is now: {received_order['status']}")
    
    # Verify stock got deducted for the dealer
    res = requests.get(f"{BASE_URL}/api/v1/dealer/stock", headers=dealer_headers)
    assert res.status_code == 200, f"Failed to get dealer stock: {res.text}"
    stocks = res.json()
    fert_stock = next((s for s in stocks if s["input_name"] == target_rec["fertilizer_type"]), None)
    assert fert_stock is not None
    print(f"Deducted stock level for {target_rec['fertilizer_type']}: {fert_stock['quantity_available']} kg (expected < 1000)")
    assert fert_stock["quantity_available"] < 1000.0, "Dealer stock should be deducted after order fulfillment"
    
    print("\n=== ALL INTEGRATION TESTS PASSED SUCCESSFULLY! ===")

if __name__ == "__main__":
    main()
