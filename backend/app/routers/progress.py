from collections import Counter, defaultdict

from fastapi import APIRouter, Depends
from sqlmodel import Session as DBSession
from sqlmodel import select

from app.db import get_session
from app.deps import get_device
from app.models import Device, Evaluation, Session
from app.schemas import (
    ProgressResponse,
    RecurringGapItem,
    ScoreOverTimeItem,
    WeakTopicItem,
)
from app.traits import OPTIONS_BY_ID

router = APIRouter(prefix="/api", tags=["progress"])


@router.get("/progress", response_model=ProgressResponse)
def get_progress(
    device: Device = Depends(get_device),
    db: DBSession = Depends(get_session),
) -> ProgressResponse:
    """Return aggregated learning progress for the current device."""
    rows = db.exec(
        select(Session, Evaluation)
        .join(Evaluation, Evaluation.session_id == Session.id)
        .where(Session.device_id == device.id)
        .order_by(Session.created_at.asc())
    ).all()

    if not rows:
        return ProgressResponse(
            sessions_count=0,
            average_score=0,
            score_over_time=[],
            recurring_gaps=[],
            score_by_trait_category={},
            weak_topics=[],
            open_exam_errors=0,
        )

    sessions_count = len(rows)
    average_score = round(sum(ev.score_total for _, ev in rows) / sessions_count)

    score_over_time: list[ScoreOverTimeItem] = []
    gap_counts: Counter[str] = Counter()
    trait_scores: dict[str, dict[str, list[int]]] = defaultdict(lambda: defaultdict(list))
    topic_scores: dict[str, list[int]] = defaultdict(list)
    topic_display: dict[str, str] = {}

    for sess, ev in rows:
        ts = sess.finished_at or sess.created_at
        score_over_time.append(
            ScoreOverTimeItem(
                date=ts.date().isoformat(),
                score=ev.score_total,
                topic=sess.topic_title,
            )
        )

        for raw_gap in ev.gaps:
            normalized_gap = raw_gap.strip().lower()
            if normalized_gap:
                gap_counts[normalized_gap] += 1

        for tid in sess.trait_ids:
            opt = OPTIONS_BY_ID.get(tid)
            if opt is not None:
                trait_scores[opt.category_id][tid].append(ev.score_total)

        topic_key = sess.topic_title.strip().lower()
        if topic_key:
            topic_display[topic_key] = sess.topic_title.strip()
            topic_scores[topic_key].append(ev.score_total)

    recurring_gaps = [
        RecurringGapItem(gap=gap, count=count)
        for gap, count in sorted(gap_counts.items(), key=lambda item: (-item[1], item[0]))[:10]
    ]

    score_by_trait_category = {
        cat_id: {
            tid: round(sum(scores) / len(scores))
            for tid, scores in traits_map.items()
        }
        for cat_id, traits_map in trait_scores.items()
    }

    weak_topics = sorted(
        [
            WeakTopicItem(
                topic=topic_display[key],
                avg_score=round(sum(scores) / len(scores)),
            )
            for key, scores in topic_scores.items()
        ],
        key=lambda item: (item.avg_score, item.topic.lower()),
    )[:5]

    return ProgressResponse(
        sessions_count=sessions_count,
        average_score=average_score,
        score_over_time=score_over_time,
        recurring_gaps=recurring_gaps,
        score_by_trait_category=score_by_trait_category,
        weak_topics=weak_topics,
        open_exam_errors=0,
    )
