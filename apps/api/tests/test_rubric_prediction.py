"""Per-component required-score prediction tests.

Covers ``requiredPerComponent`` added to ``evaluate_course_rubric``:
for each target letter (A/A-/B+/B) and each component that still has
remaining weight, the score that component needs assuming every other
remaining component scores at the current graded average (the pooled
average needed for the target when nothing is graded yet).

Formula (mirrored in packages/shared/src/rubric.ts, using the ROUNDED
rawAccumulated / gradedWeight / ungradedWeight):

    othersAvg       = gradedWeight > 0 ? raw / gradedWeight * 100 : None
    pooled          = (targetMin - raw) / ungradedWeight * 100
    effectiveOthers = othersAvg if othersAvg is not None else pooled
    x = ((targetMin - raw) - effectiveOthers * (ungradedWeight - w) / 100)
        * 100 / w
    raw >= targetMin or x <= 0 -> secured, requiredScore 0
    0 < x <= 100               -> reachable, requiredScore round1(x)
    x > 100                    -> unreachable, requiredScore None
"""

from __future__ import annotations

from app.services.rubric import evaluate_course_rubric, validate_course_rubric


def _comp(cid, name, category, weight, score=None, items=None, frequency="1x"):
    return {
        "id": cid,
        "name": name,
        "category": category,
        "weight": weight,
        "frequencyNote": frequency,
        "score": score,
        "items": items or [],
    }


def _rubric(components):
    return {
        "templateKey": "custom",
        "maxScoreCap": 100,
        "gradeMode": "projected",
        "components": components,
    }


def _row(rows, letter, component_id):
    matches = [
        r for r in rows if r["letter"] == letter and r["componentId"] == component_id
    ]
    assert len(matches) == 1, f"expected exactly 1 row for {letter}/{component_id}"
    return matches[0]


def _s1_rubric():
    return _rubric(
        [
            _comp("kuis", "Kuis", "kuis", 20, score=90),
            _comp("uts", "UTS", "uts", 30, score=None),
            _comp("uas", "UAS", "uas", 50, score=None),
        ]
    )


def test_s1_reachable_requirements_assuming_current_average():
    # raw=18, graded=20, ungraded=80, othersAvg=90.
    # Target A(85): UTS = ((85-18) - 90*50/100)*100/30 = 73.3
    #               UAS = ((85-18) - 90*30/100)*100/50 = 80.0
    result = evaluate_course_rubric(_s1_rubric())
    assert result["rawAccumulated"] == 18.0
    assert result["gradedWeight"] == 20.0
    assert result["ungradedWeight"] == 80.0

    rows = result["requiredPerComponent"]
    # Fully graded Kuis has no remaining weight -> excluded.
    assert {r["componentId"] for r in rows} == {"uts", "uas"}
    # 4 targets x 2 remaining components, target-major ordering.
    assert len(rows) == 8
    assert [(r["letter"], r["componentId"]) for r in rows[:2]] == [
        ("A", "uts"),
        ("A", "uas"),
    ]
    assert [r["targetMin"] for r in rows] == [85, 85, 80, 80, 75, 75, 70, 70]

    uts_a = _row(rows, "A", "uts")
    assert uts_a["status"] == "reachable"
    assert uts_a["requiredScore"] == 73.3
    assert uts_a["assumedOthersAvg"] == 90.0
    assert uts_a["remainingWeight"] == 30.0
    assert uts_a["componentName"] == "UTS"
    assert uts_a["category"] == "uts"
    assert uts_a["targetMin"] == 85

    uas_a = _row(rows, "A", "uas")
    assert uas_a["status"] == "reachable"
    assert uas_a["requiredScore"] == 80.0
    assert uas_a["assumedOthersAvg"] == 90.0
    assert uas_a["remainingWeight"] == 50.0

    # Target B(70): UTS = ((70-18) - 90*50/100)*100/30 = 23.3
    #               UAS = ((70-18) - 90*30/100)*100/50 = 50.0
    assert _row(rows, "B", "uts")["requiredScore"] == 23.3
    assert _row(rows, "B", "uts")["status"] == "reachable"
    assert _row(rows, "B", "uas")["requiredScore"] == 50.0


def test_s1_via_validated_model():
    result = evaluate_course_rubric(validate_course_rubric(_s1_rubric()))
    assert _row(result["requiredPerComponent"], "A", "uts")["requiredScore"] == 73.3
    assert _row(result["requiredPerComponent"], "A", "uas")["requiredScore"] == 80.0
    assert _row(result["requiredPerComponent"], "A", "uts")["componentName"] == "UTS"


def test_s2_nothing_graded_every_component_needs_pooled_average():
    # Kuis20/UTS30/UAS50 all null: graded=0, raw=0, ungraded=100.
    # pooled for B(70) = 70/100*100 = 70.0, so every component needs
    # 70.0 (self-consistent: scoring 70 everywhere lands exactly on 70).
    # Note: a 70/80 pooled figure would require ungradedWeight=80,
    # which this scenario (total weight 100) does not have; see the
    # total-weight-80 case in test_pooled_average_with_ungraded_80.
    result = evaluate_course_rubric(
        _rubric(
            [
                _comp("kuis", "Kuis", "kuis", 20, score=None),
                _comp("uts", "UTS", "uts", 30, score=None),
                _comp("uas", "UAS", "uas", 50, score=None),
            ]
        )
    )
    assert result["gradedWeight"] == 0.0
    assert result["rawAccumulated"] == 0.0
    assert result["ungradedWeight"] == 100.0

    rows = result["requiredPerComponent"]
    assert len(rows) == 12  # 4 targets x 3 components
    for component_id in ("kuis", "uts", "uas"):
        row_b = _row(rows, "B", component_id)
        assert row_b["status"] == "reachable"
        assert row_b["requiredScore"] == 70.0
        assert row_b["assumedOthersAvg"] is None
        row_a = _row(rows, "A", component_id)
        assert row_a["requiredScore"] == 85.0
        assert row_a["assumedOthersAvg"] is None


def test_pooled_average_with_ungraded_80():
    # Nothing graded and total weight 80: pooled for B(70) is
    # 70/80*100 = 87.5, so every component needs 87.5.
    result = evaluate_course_rubric(
        _rubric(
            [
                _comp("kuis", "Kuis", "kuis", 20, score=None),
                _comp("uts", "UTS", "uts", 10, score=None),
                _comp("uas", "UAS", "uas", 50, score=None),
            ]
        )
    )
    assert result["ungradedWeight"] == 80.0
    rows = result["requiredPerComponent"]
    for component_id in ("kuis", "uts", "uas"):
        row_b = _row(rows, "B", component_id)
        assert row_b["requiredScore"] == 87.5
        assert row_b["status"] == "reachable"
        assert row_b["assumedOthersAvg"] is None


def test_s4_sub_items_partial_remaining_weight():
    # Kuis weight20, "10x", 2 of 10 items scored 90/80; UTS weight80 null.
    # gradedWeight = 20*2/10 = 4, raw = ((90+80)/10)*0.2 = 3.4,
    # ungraded = 96, Kuis remaining = 16, othersAvg = 3.4/4*100 = 85.
    # Target A(85) with the formula above:
    #   Kuis = ((85-3.4) - 85*(96-16)/100)*100/16 = 85.0 reachable
    #   UTS  = ((85-3.4) - 85*(96-80)/100)*100/80 = 85.0 reachable
    # (other remaining weight is ungraded-w: 96-16=80 for Kuis. Using
    # 80-16=64 instead would wrongly give 170/unreachable; scoring the
    # remaining items and UTS at the current 85 average lands exactly
    # on 85, which is the self-consistent answer.)
    items = [
        {"id": f"kuis-item-{i}", "name": f"Kuis {i}", "score": s, "lmsGradeItemId": None}
        for i, s in enumerate(
            [90, 80, None, None, None, None, None, None, None, None], start=1
        )
    ]
    result = evaluate_course_rubric(
        _rubric(
            [
                _comp("kuis", "Kuis", "kuis", 20, score=85.0, items=items, frequency="10x"),
                _comp("uts", "UTS", "uts", 80, score=None),
            ]
        )
    )
    assert result["gradedWeight"] == 4.0
    assert result["rawAccumulated"] == 3.4
    assert result["ungradedWeight"] == 96.0

    rows = result["requiredPerComponent"]
    kuis_a = _row(rows, "A", "kuis")
    assert kuis_a["remainingWeight"] == 16.0
    assert kuis_a["assumedOthersAvg"] == 85.0
    assert kuis_a["requiredScore"] == 85.0
    assert kuis_a["status"] == "reachable"

    uts_a = _row(rows, "A", "uts")
    assert uts_a["remainingWeight"] == 80.0
    assert uts_a["requiredScore"] == 85.0
    assert uts_a["status"] == "reachable"


def test_secured_when_raw_already_meets_target():
    # Kuis weight80 score100, UTS weight20 null: raw=80, ungraded=20.
    result = evaluate_course_rubric(
        _rubric(
            [
                _comp("kuis", "Kuis", "kuis", 80, score=100),
                _comp("uts", "UTS", "uts", 20, score=None),
            ]
        )
    )
    assert result["rawAccumulated"] == 80.0
    assert result["ungradedWeight"] == 20.0

    rows = result["requiredPerComponent"]
    # B+(75) and below are already secured by raw=80 alone.
    for letter in ("B+", "B", "A-"):
        row = _row(rows, letter, "uts")
        assert row["status"] == "secured", letter
        assert row["requiredScore"] == 0
        assert row["assumedOthersAvg"] == 100.0
    # Target A(85): UTS is the only remaining component, so the other
    # remaining weight is ungraded-w = 20-20 = 0 and
    # x = ((85-80) - 100*0/100)*100/20 = 25.0 reachable.
    row_a = _row(rows, "A", "uts")
    assert row_a["status"] == "reachable"
    assert row_a["requiredScore"] == 25.0


def test_secured_when_other_components_alone_reach_target():
    # Graded weight50 score100 (raw50); remaining B(10) + C(40),
    # othersAvg=100, ungraded=50. Target B(70) for B:
    # x = ((70-50) - 100*(50-10)/100)*100/10 = -200 -> secured 0,
    # even though raw (50) has not reached the target yet.
    result = evaluate_course_rubric(
        _rubric(
            [
                _comp("kuis", "Kuis", "kuis", 50, score=100),
                _comp("tugas", "Tugas", "tugas", 10, score=None),
                _comp("uas", "UAS", "uas", 40, score=None),
            ]
        )
    )
    rows = result["requiredPerComponent"]
    row_b = _row(rows, "B", "tugas")
    assert row_b["status"] == "secured"
    assert row_b["requiredScore"] == 0
    # UAS: x = ((70-50) - 100*(50-40)/100)*100/40 = 25.0 reachable.
    row_c = _row(rows, "B", "uas")
    assert row_c["status"] == "reachable"
    assert row_c["requiredScore"] == 25.0


def test_unreachable_when_even_100_is_not_enough():
    # Kuis weight20 score10 (raw2), UTS weight80 null (only remaining).
    # Target A(85): x = ((85-2) - 10*0/100)*100/80 = 103.8 -> unreachable.
    result = evaluate_course_rubric(
        _rubric(
            [
                _comp("kuis", "Kuis", "kuis", 20, score=10),
                _comp("uts", "UTS", "uts", 80, score=None),
            ]
        )
    )
    row_a = _row(result["requiredPerComponent"], "A", "uts")
    assert row_a["status"] == "unreachable"
    assert row_a["requiredScore"] is None
    assert row_a["assumedOthersAvg"] == 10.0


def test_no_remaining_weight_yields_empty_list():
    # Fully graded: ungradedWeight=0 -> requiredPerComponent == [].
    result = evaluate_course_rubric(
        _rubric([_comp("kuis", "Kuis", "kuis", 100, score=95)])
    )
    assert result["rawAccumulated"] == 95.0
    assert result["ungradedWeight"] == 0.0
    assert result["requiredPerComponent"] == []


def test_row_shape_exact_keys():
    result = evaluate_course_rubric(_s1_rubric())
    expected = {
        "letter",
        "targetMin",
        "componentId",
        "componentName",
        "category",
        "remainingWeight",
        "assumedOthersAvg",
        "requiredScore",
        "status",
    }
    assert result["requiredPerComponent"]
    for row in result["requiredPerComponent"]:
        assert set(row) == expected
