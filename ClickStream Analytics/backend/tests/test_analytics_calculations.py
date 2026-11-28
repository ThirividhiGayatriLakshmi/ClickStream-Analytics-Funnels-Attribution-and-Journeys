from tests.conftest import register_and_get_headers


def _seed_reference_like_dataset(client, headers):
    users_csv = "\n".join(
        ["user_id,name,email,registration_date,location"]
        + [f"u{i},User {i},u{i}@test.com,2026-01-01,NYC" for i in range(1, 7)]
    )
    products_csv = (
        "product_id,category,product_name,price\n"
        "p1,Electronics,Laptop,1000\n"
        "p2,Electronics,Phone,500\n"
    )
    orders_csv = (
        "order_id,user_id,order_date,total_amount,order_status\n"
        "o1,u1,2026-01-10,1000,completed\n"
        "o2,u1,2026-01-15,500,completed\n"
        "o3,u2,2026-01-12,500,completed\n"
    )
    # Chronological behaviors carefully designed to test sequential vs independent funnel & attribution:
    # u1: view (google/winter) -> wishlist (google/winter) -> cart (email/promo) -> purchase (repeat buyer -> High Value)
    # u2: cart (direct/none) -> view (direct/none) -> purchase (u2 had cart BEFORE view, so counts in independent view & cart, NOT View->Cart!)
    # u3: view -> wishlist -> cart (no purchase -> Potential Customer)
    # u4: view -> view -> view (no cart/purchase -> Browser)
    # u5: view (1 view -> Low Engagement)
    # u6: cart only (no view, no purchase)
    events_csv = (
        "event_id,user_id,product_id,event_type,event_time,session_id,traffic_source,campaign\n"
        "e1,u1,p1,view,2026-01-10T09:00:00Z,s1,google,winter\n"
        "e2,u1,p1,wishlist,2026-01-10T09:05:00Z,s1,google,winter\n"
        "e3,u1,p1,cart,2026-01-10T09:10:00Z,s1,email,promo\n"
        "e4,u1,p1,purchase,2026-01-10T09:15:00Z,s1,email,promo\n"
        "e5,u1,p2,purchase,2026-01-15T12:00:00Z,s1b,email,promo\n"
        "e6,u2,p2,cart,2026-01-12T10:00:00Z,s2,direct,none\n"
        "e7,u2,p2,view,2026-01-12T10:05:00Z,s2,direct,none\n"
        "e8,u2,p2,purchase,2026-01-12T10:10:00Z,s2,direct,none\n"
        "e9,u3,p1,view,2026-01-13T11:00:00Z,s3,social,spring\n"
        "e10,u3,p1,wishlist,2026-01-13T11:02:00Z,s3,social,spring\n"
        "e11,u3,p1,cart,2026-01-13T11:04:00Z,s3,social,spring\n"
        "e12,u4,p1,view,2026-01-14T14:00:00Z,s4,organic,seo\n"
        "e13,u4,p2,view,2026-01-14T14:01:00Z,s4,organic,seo\n"
        "e14,u4,p2,view,2026-01-14T14:02:00Z,s4,organic,seo\n"
        "e15,u5,p1,view,2026-01-14T16:00:00Z,s5,organic,seo\n"
        "e16,u6,p1,cart,2026-01-14T17:00:00Z,s6,social,spring\n"
    )
    for dtype, content in [
        ("users", users_csv),
        ("products", products_csv),
        ("orders", orders_csv),
        ("events", events_csv),
    ]:
        r = client.post(
            "/api/datasets/upload",
            headers=headers,
            data={"dataset_type": dtype, "replace_existing": "true"},
            files={"file": (f"{dtype}.csv", content.encode("utf-8"), "text/csv")},
        )
        assert r.status_code == 201, r.text


def test_dashboard_funnel_journey_attribution_segmentation_and_recommendations(client):
    headers = register_and_get_headers(client, "analyst@test.io", role="admin")
    _seed_reference_like_dataset(client, headers)

    # 1. Dashboard Overview KPIs verified against independent arithmetic
    ov = client.get("/api/dashboard/overview", headers=headers).json()
    kpis = ov["kpis"]
    assert kpis["total_users"] == 6
    assert kpis["total_events"] == 16
    assert kpis["total_products"] == 2
    assert kpis["total_orders"] == 3
    assert kpis["total_purchases"] == 3
    assert kpis["revenue"] == 2000.0
    assert round(kpis["average_order_value"], 2) == 666.67
    assert kpis["active_customers"] == 6
    # Distinct purchase users = {u1, u2} (2) / Distinct view users = {u1, u2, u3, u4, u5} (5) = 40.0%
    assert kpis["overall_conversion_rate"] == 40.0

    # 2. Funnel: Independent participation vs Strict Sequential Progression
    funnel = client.get("/api/funnel/overview", headers=headers).json()
    indep = {s["stage"]: s["distinct_users"] for s in funnel["independent_participation"]["stages"]}
    assert indep == {"view": 5, "wishlist": 2, "cart": 4, "purchase": 2}

    seq_strict = {s["stage"]: s["users"] for s in funnel["sequential_progression"]["strict_funnel"]}
    # Only u1 and u3 had View <= Cart (u2 had Cart BEFORE View, u6 had no View)
    assert seq_strict["view"] == 5
    assert seq_strict["cart"] == 2
    # Only u1 completed View -> Cart -> Purchase chronologically
    assert seq_strict["purchase"] == 1
    assert funnel["sequential_progression"]["overall_sequential_conversion_pct"] == 20.0

    # 3. Customer Journeys
    top_paths = client.get("/api/journeys/top-paths", headers=headers).json()
    assert top_paths["total_sessions"] == 7
    assert top_paths["converting_sessions"] == 3
    u1_journey = client.get("/api/journeys/u1", headers=headers).json()
    assert u1_journey["has_purchased"] is True
    assert u1_journey["total_events"] == 5

    transitions = client.get("/api/journeys/transitions", headers=headers).json()
    assert len(transitions["links"]) > 0

    # 4. Attribution (u1 pre-purchase: view, wishlist, cart; u2 pre-purchase: cart, view)
    ft = client.get("/api/attribution/first-touch", headers=headers).json()
    ft_map = {x["key"]: x["credit"] for x in ft["by_touchpoint_type"]}
    assert ft_map["view"] == 1.0
    assert ft_map["cart"] == 1.0
    assert "descriptive" in ft["methodology_note"].lower()

    lt = client.get("/api/attribution/last-touch", headers=headers).json()
    lt_map = {x["key"]: x["credit"] for x in lt["by_touchpoint_type"]}
    assert lt_map["cart"] == 1.0
    assert lt_map["view"] == 1.0

    mt = client.get("/api/attribution/multi-touch", headers=headers).json()
    # Linear for u1 (3 touches: 1/3 each) + u2 (2 touches: 0.5 each) => view = 0.83, cart = 0.83, wishlist = 0.33
    lin_map = {x["key"]: x["credit"] for x in mt["linear"]["by_touchpoint_type"]}
    assert round(sum(lin_map.values()), 1) == 2.0
    # Position based u1 (0.4 view, 0.2 wishlist, 0.4 cart) + u2 (0.5 cart, 0.5 view) => view = 0.9, cart = 0.9, wishlist = 0.2
    pos_map = {x["key"]: x["credit"] for x in mt["position_based"]["by_touchpoint_type"]}
    assert pos_map["view"] == 0.9
    assert pos_map["cart"] == 0.9
    assert pos_map["wishlist"] == 0.2

    # 5. Segmentation: Behavioral vs Validated K-Means
    behav = client.post(
        "/api/segmentation/run",
        headers=headers,
        json={"method": "behavioral", "n_clusters": 4},
    ).json()
    assert behav["clusters_validated"] is False
    assert behav["validation_metrics"] is None

    km = client.post(
        "/api/segmentation/run",
        headers=headers,
        json={"method": "kmeans", "n_clusters": 4},
    ).json()
    assert km["clusters_validated"] is True
    assert "silhouette_score" in km["validation_metrics"]
    assert "davies_bouldin_index" in km["validation_metrics"]

    # 6. Recommendations derived from real DB metrics
    recs = client.get("/api/recommendations", headers=headers).json()
    assert recs["total_recommendations"] >= 1
    for rec in recs["recommendations"]:
        assert rec["supporting_metrics"]
