from app.intelligence.models import MasteryRecord, SkillPassportRecord


def issue_or_update_skill_passports(*, student_id: str, skill_name: str | None = None) -> list[dict]:
    student_id = (student_id or "").strip()
    if not student_id:
        raise ValueError("student_id is required to issue Skill Passport records.")

    records = list(MasteryRecord.objects.filter(student_id=student_id).order_by("concept_id"))
    if not records:
        return []

    eligible_concepts = [
        r.concept_id
        for r in records
        if r.evidence_count >= 1 and r.mastery_score >= 0.5
    ]
    if not eligible_concepts:
        eligible_concepts = [r.concept_id for r in records]

    resolved_skill_name = (skill_name or "").strip() or "Verified Concept Mastery & Teach-Back"
    total_evidence = sum(r.evidence_count for r in records)
    avg_score = round(sum(r.mastery_score for r in records) / len(records), 2)
    summary = (
        f"Demonstrated progress across {len(eligible_concepts)} concept(s) "
        f"(avg mastery {avg_score:.0%}, {total_evidence} total learning evidence item(s))."
    )

    passport = SkillPassportRecord.objects.filter(
        student_id=student_id,
        skill_name=resolved_skill_name,
    ).first()

    if passport:
        passport.concept_ids = eligible_concepts
        passport.evidence_summary = summary
        passport.save()
    else:
        passport = SkillPassportRecord.objects.create(
            student_id=student_id,
            skill_name=resolved_skill_name,
            concept_ids=eligible_concepts,
            evidence_summary=summary,
        )

    return list_skill_passports(student_id=student_id)


def list_skill_passports(*, student_id: str) -> list[dict]:
    student_id = (student_id or "").strip()
    if not student_id:
        raise ValueError("student_id is required to list Skill Passport records.")

    qs = SkillPassportRecord.objects.filter(student_id=student_id).order_by("-issued_at")
    return [
        {
            "passport_id": str(p.passport_id),
            "student_id": p.student_id,
            "skill_name": p.skill_name,
            "concept_ids": p.concept_ids,
            "evidence_summary": p.evidence_summary,
            "verification_code": p.verification_code,
            "verification_url": p.verification_url,
            "issued_at": p.issued_at.isoformat(),
        }
        for p in qs
    ]
