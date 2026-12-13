"""Dashboard statistics, computed from real database rows and scoped to the user's role."""
from datetime import timedelta, timezone

from flask import Blueprint, jsonify
from flask_jwt_extended import current_user, jwt_required
from sqlalchemy import func

from ..extensions import db
from ..models import CATEGORIES, PRIORITIES, STATUSES, Ticket, TicketHistory, utcnow
from .tickets import visible_tickets_query

dashboard_bp = Blueprint("dashboard", __name__)

TREND_DAYS = 30


def utc_day(dt):
    """Calendar day in UTC (SQLite returns naive datetimes, which are already UTC)."""
    return (dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt.astimezone(timezone.utc)).date()


def grouped_counts(base_query, column, keys):
    """Return {key: count} for every allowed key (zero when there are no rows)."""
    rows = base_query.with_entities(column, func.count(Ticket.id)).group_by(column).all()
    found = dict(rows)
    return {key: found.get(key, 0) for key in keys}


@dashboard_bp.get("/stats")
@jwt_required()
def stats():
    base = visible_tickets_query(current_user).order_by(None)

    by_status = grouped_counts(base, Ticket.status, STATUSES)
    by_priority = grouped_counts(base, Ticket.priority, PRIORITIES)
    by_category = grouped_counts(base, Ticket.category, CATEGORIES)
    total = sum(by_status.values())

    # Daily trend for the last 30 days: tickets created vs. tickets resolved.
    today = utcnow().date()
    start_day = today - timedelta(days=TREND_DAYS - 1)
    days = [start_day + timedelta(days=i) for i in range(TREND_DAYS)]
    created_per_day = {d: 0 for d in days}
    resolved_per_day = {d: 0 for d in days}

    since = utcnow() - timedelta(days=TREND_DAYS)
    visible_ids = base.with_entities(Ticket.id)
    for (created_at,) in base.filter(Ticket.created_at >= since).with_entities(Ticket.created_at):
        if utc_day(created_at) in created_per_day:
            created_per_day[utc_day(created_at)] += 1
    resolved_rows = (
        db.session.query(TicketHistory.changed_at)
        .filter(TicketHistory.ticket_id.in_(visible_ids.scalar_subquery()),
                TicketHistory.new_status == "Resolved",
                TicketHistory.old_status != "Resolved",
                TicketHistory.changed_at >= since)
    )
    for (changed_at,) in resolved_rows:
        if utc_day(changed_at) in resolved_per_day:
            resolved_per_day[utc_day(changed_at)] += 1

    recent = base.order_by(Ticket.created_at.desc(), Ticket.id.desc()).limit(5).all()
    unassigned = base.filter(Ticket.assigned_to.is_(None), Ticket.status.in_(("Open", "In Progress"))).count()

    return jsonify({
        "scope": current_user.role,
        "totals": {
            "total": total,
            "open": by_status["Open"],
            "in_progress": by_status["In Progress"],
            "resolved": by_status["Resolved"],
            "closed": by_status["Closed"],
            # "High priority" = High or Critical tickets that still need work.
            "high_priority": base.filter(
                Ticket.priority.in_(("High", "Critical")), Ticket.status.in_(("Open", "In Progress"))
            ).count(),
            "unassigned": unassigned,
        },
        "by_status": [{"name": k, "value": v} for k, v in by_status.items()],
        "by_priority": [{"name": k, "value": v} for k, v in by_priority.items()],
        "by_category": [{"name": k, "value": v} for k, v in by_category.items()],
        "trend": [
            {"date": d.isoformat(), "created": created_per_day[d], "resolved": resolved_per_day[d]}
            for d in days
        ],
        "recent_tickets": [t.to_dict() for t in recent],
    })
