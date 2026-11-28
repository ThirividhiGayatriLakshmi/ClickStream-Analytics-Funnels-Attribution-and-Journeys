import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List

from pymongo.database import Database

from app.models.collections import Collections
from app.services.analytics import get_dashboard_overview
from app.services.attribution_service import get_multi_touch_attribution
from app.services.funnel_service import get_funnel_overview
from app.services.segmentation_service import get_segmentation_overview


def generate_recommendations(db: Database) -> Dict[str, Any]:
    """
    Generate data-driven business recommendations directly from stored MongoDB analytics.
    Never returns hardcoded metrics.
    """
    overview = get_dashboard_overview(db)
    kpis = overview["kpis"]
    funnel = get_funnel_overview(db)
    seg_overview = get_segmentation_overview(db)
    attribution = get_multi_touch_attribution(db)

    total_events = kpis["total_events"]
    if total_events == 0:
        return {
            "generated_at": datetime.now(timezone.utc).isoformat(),
            "recommendations": [],
            "summary": "No clickstream event data found in MongoDB. Upload datasets to generate recommendations.",
        }

    recommendations: List[Dict[str, Any]] = []
    now = datetime.now(timezone.utc)

    # 1. Cart Abandonment Analysis
    pairwise = {p["transition"]: p for p in funnel["sequential_progression"]["pairwise_transitions"]}
    cart_to_purchase = pairwise.get("Cart -> Purchase", {})
    cart_drop = cart_to_purchase.get("drop_off_pct", 0.0)
    cart_conv = cart_to_purchase.get("conversion_pct", 0.0)
    cart_users = cart_to_purchase.get("from_users", 0)
    if cart_users > 0 and cart_drop >= 50.0:
        recommendations.append(
            {
                "recommendation_id": str(uuid.uuid4()),
                "category": "Checkout Optimization",
                "priority": "high" if cart_drop >= 70.0 else "medium",
                "title": "Reduce High Cart-to-Purchase Drop-Off",
                "finding": (
                    f"{cart_drop:.1f}% of cart users ({cart_users:,} total cart users) did not complete a purchase "
                    f"(Cart -> Purchase conversion: {cart_conv:.1f}%)."
                ),
                "action": (
                    "Streamline the checkout flow, introduce guest checkout, display shipping costs upfront, "
                    "and trigger automated cart-abandonment reminders within 2 hours."
                ),
                "supporting_metrics": {
                    "cart_users": cart_users,
                    "cart_to_purchase_pct": cart_conv,
                    "cart_drop_off_pct": cart_drop,
                },
                "generated_at": now,
            }
        )

    # 2. Product View to Purchase / Cart Bottleneck
    view_to_cart = pairwise.get("View -> Cart", {})
    view_users = view_to_cart.get("from_users", 0)
    view_cart_conv = view_to_cart.get("conversion_pct", 0.0)
    overall_conv = kpis["overall_conversion_rate"]
    if view_users > 0 and (overall_conv < 40.0 or view_cart_conv < 70.0):
        recommendations.append(
            {
                "recommendation_id": str(uuid.uuid4()),
                "category": "Product Experience",
                "priority": "high" if overall_conv < 25.0 else "medium",
                "title": "Improve Product Page Conversion & Add-to-Cart Intent",
                "finding": (
                    f"Overall viewer-to-buyer conversion is {overall_conv:.1f}% across {view_users:,} viewing users "
                    f"(View -> Cart progression: {view_cart_conv:.1f}%)."
                ),
                "action": (
                    "Enhance product detail pages with social proof from customer reviews, clearer pricing/availability cues, "
                    "size/fit guidance, and prominent above-the-fold Add-to-Cart CTAs."
                ),
                "supporting_metrics": {
                    "viewing_users": view_users,
                    "view_to_cart_pct": view_cart_conv,
                    "overall_conversion_rate_pct": overall_conv,
                },
                "generated_at": now,
            }
        )

    # 3. Low Engagement & Browser Segments
    seg_map = {s["segment"]: s for s in seg_overview.get("segments", [])}
    total_customers = seg_overview.get("total_customers", 0)
    low_eng = seg_map.get("Low Engagement")
    browser = seg_map.get("Browser")
    potential = seg_map.get("Potential Customer")
    high_val = seg_map.get("High Value Customer")

    if low_eng and total_customers > 0 and low_eng["share_pct"] >= 20.0:
        recommendations.append(
            {
                "recommendation_id": str(uuid.uuid4()),
                "category": "Lifecycle Engagement",
                "priority": "high" if low_eng["share_pct"] >= 30.0 else "medium",
                "title": "Re-Engage Low-Engagement Users",
                "finding": (
                    f"{low_eng['customer_count']:,} customers ({low_eng['share_pct']:.1f}%) fall in the Low Engagement segment "
                    f"with an average of {low_eng['avg_views']:.1f} views and {low_eng['avg_purchases']:.2f} purchases."
                ),
                "action": (
                    "Launch segmented reactivation campaigns using personalized category recommendations and time-bound welcome/win-back incentives."
                ),
                "supporting_metrics": {
                    "low_engagement_customers": low_eng["customer_count"],
                    "low_engagement_share_pct": low_eng["share_pct"],
                },
                "generated_at": now,
            }
        )

    # 4. High-Value Customer Retention
    if high_val and total_customers > 0:
        recommendations.append(
            {
                "recommendation_id": str(uuid.uuid4()),
                "category": "VIP Retention",
                "priority": "medium",
                "title": "Protect & Expand High-Value Customer Cohort",
                "finding": (
                    f"{high_val['customer_count']:,} High Value Customers ({high_val['share_pct']:.1f}% of base) "
                    f"generated ${high_val['total_revenue']:,.2f} in total revenue (avg spend ${high_val['avg_spending']:,.2f})."
                ),
                "action": (
                    "Enroll this cohort in a VIP loyalty tier with early product access, free shipping perks, and personalized replenishment nudges."
                ),
                "supporting_metrics": {
                    "high_value_customers": high_val["customer_count"],
                    "high_value_revenue": high_val["total_revenue"],
                    "avg_spending": high_val["avg_spending"],
                },
                "generated_at": now,
            }
        )

    # 5. Potential Customer Conversion (Wishlist/Cart nurtures)
    if potential and total_customers > 0 and potential["share_pct"] >= 20.0:
        recommendations.append(
            {
                "recommendation_id": str(uuid.uuid4()),
                "category": "Nurture & Conversion",
                "priority": "high",
                "title": "Convert High-Intent Potential Customers",
                "finding": (
                    f"{potential['customer_count']:,} Potential Customers ({potential['share_pct']:.1f}%) show strong wishlist/cart "
                    f"intent (avg {potential['avg_cart']:.1f} cart, {potential['avg_wishlist']:.1f} wishlist events) but low repeat conversion."
                ),
                "action": (
                    "Trigger price-drop and low-stock notifications on wishlisted items and offer first-order or bundle incentives."
                ),
                "supporting_metrics": {
                    "potential_customers": potential["customer_count"],
                    "potential_share_pct": potential["share_pct"],
                    "avg_cart": potential["avg_cart"],
                    "avg_wishlist": potential["avg_wishlist"],
                },
                "generated_at": now,
            }
        )

    # 6. Campaign / Channel Attribution Review
    campaign_rows = attribution.get("campaign_comparison", [])
    if len(campaign_rows) >= 2:
        sorted_camps = sorted(campaign_rows, key=lambda c: c["last_touch"])
        weakest = sorted_camps[0]
        strongest = sorted_camps[-1]
        if strongest["last_touch"] > 0 and weakest["last_touch"] < strongest["last_touch"] * 0.5:
            recommendations.append(
                {
                    "recommendation_id": str(uuid.uuid4()),
                    "category": "Marketing Attribution",
                    "priority": "medium",
                    "title": f"Review Underperforming Campaign '{weakest['campaign']}'",
                    "finding": (
                        f"Campaign '{weakest['campaign']}' accounts for {weakest['last_touch']:.1f} last-touch conversions "
                        f"compared to {strongest['last_touch']:.1f} for top campaign '{strongest['campaign']}' "
                        f"(assisted touches: {weakest['assisted']:.0f})."
                    ),
                    "action": (
                        "Evaluate audience targeting and landing page relevance for underperforming campaigns, and reallocate "
                        "budget toward channels with stronger assisted and multi-touch conversion efficiency."
                    ),
                    "supporting_metrics": {
                        "weakest_campaign": weakest["campaign"],
                        "weakest_last_touch": weakest["last_touch"],
                        "strongest_campaign": strongest["campaign"],
                        "strongest_last_touch": strongest["last_touch"],
                    },
                    "generated_at": now,
                }
            )

    # Persist snapshot to MongoDB recommendations collection
    db[Collections.RECOMMENDATIONS].delete_many({})
    if recommendations:
        db[Collections.RECOMMENDATIONS].insert_many([r.copy() for r in recommendations])

    for rec in recommendations:
        if hasattr(rec.get("generated_at"), "isoformat"):
            rec["generated_at"] = rec["generated_at"].isoformat()

    return {
        "generated_at": now.isoformat(),
        "total_recommendations": len(recommendations),
        "recommendations": recommendations,
    }
