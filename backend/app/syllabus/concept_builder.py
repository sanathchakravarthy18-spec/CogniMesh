import re


def _clean_topic(value):
    value = re.sub(r"^\s*(?:[-•*]|\d+[.)]\s*)", "", value)
    value = re.sub(r"^\s*(?:Module|Unit|Chapter)\s*\d+\s*[:.-]?\s*", "", value, flags=re.I)
    value = re.sub(r"\s+", " ", value)
    return value.strip(" :-•").rstrip(".")


def build_modules(extracted_text):
    """Extract modules and concepts from many syllabus layouts."""
    modules = []
    current_module = None

    lines = []
    for raw_line in extracted_text.splitlines():
        line = re.sub(r"^--- Page \d+ ---$", "", raw_line).strip()
        if line:
            lines.append(line)

    module_pattern = re.compile(
        r"^(?:MODULE|UNIT|CHAPTER)\s*(\d+)\s*(?:[:.-]\s*|\s+)(.+)$",
        re.I,
    )

    heading_pattern = re.compile(
        r"^(?:\d+[.)]\s*)?([A-Za-z][A-Za-z0-9 &'()/,-]{2,100})$"
    )

    ignored_prefixes = re.compile(
        r"^(?:course|subject|code|credits|semester|department|programme|objectives?|outcomes?|references?|textbooks?|bibliography|evaluation|assessment|prerequisite|co[- ]?po|page)\b",
        re.I,
    )

    for line in lines:
        module_match = module_pattern.match(line)
        if module_match:
            title = _clean_topic(module_match.group(2))
            current_module = {
                "module_number": int(module_match.group(1)),
                "title": title,
                "topics": [],
            }
            modules.append(current_module)
            continue

        numbered_heading = re.match(r"^(\d+)[.)]\s*(.+)$", line)
        if numbered_heading:
            topic = _clean_topic(numbered_heading.group(2))
            if len(topic) >= 3 and len(topic) <= 140:
                if not current_module:
                    current_module = {
                        "module_number": 1,
                        "title": "Extracted Syllabus Concepts",
                        "topics": [],
                    }
                    modules.append(current_module)
                elif numbered_heading.group(1) == "1" and current_module["topics"]:
                    # Multiple numbered sections in PDFs without module headings
                    next_number = len(modules) + 1
                    current_module = {
                        "module_number": next_number,
                        "title": "Numbered Syllabus Section",
                        "topics": [],
                    }
                    modules.append(current_module)
                if topic not in current_module["topics"]:
                    current_module["topics"].append(topic)
            continue

        if not current_module:
            continue

        bullet_match = re.match(r"^\s*(?:[-•*]|\d+[.)])\s*(.+)$", line)
        if bullet_match:
            topic = _clean_topic(bullet_match.group(1))
            if topic and len(topic) <= 180 and topic not in current_module["topics"]:
                current_module["topics"].append(topic)
            continue

        heading_match = heading_pattern.match(line)
        if heading_match:
            topic = _clean_topic(heading_match.group(1))
            if (
                len(topic) >= 4
                and len(topic) <= 140
                and not ignored_prefixes.match(topic)
                and topic not in current_module["topics"]
            ):
                current_module["topics"].append(topic)

    # Fallback: extract meaningful sentences/headings for PDFs without module labels.
    if not modules:
        current_module = {
            "module_number": 1,
            "title": "Extracted Syllabus Concepts",
            "topics": [],
        }

        table_noise = re.compile(
            r"^(?:type|example|mutability|common purpose|immutability|integer|float|text sequence|logical conditions|whole numbers|decimal|absence of|ordered|unordered|immutable|useful for|supports|python provides)",
            re.I,
        )

        for line in lines:
            numbered_heading = re.match(r"^(\d+)[.)]\s*(.+)$", line)
            if numbered_heading:
                topic = _clean_topic(numbered_heading.group(2))
            else:
                topic = ""

            if (
                topic
                and not ignored_prefixes.match(topic)
                and not table_noise.match(topic)
                and 4 <= len(topic) <= 140
                and topic not in current_module["topics"]
            ):
                current_module["topics"].append(topic)

        if current_module["topics"]:
            modules.append(current_module)

    if not any(re.match(r"^(?:MODULE|UNIT|CHAPTER)", line, re.I) for line in lines):
        numbered_topics = []
        for line in lines:
            match = re.match(r"^(\d+)[.)]\s*(.+)$", line)
            if match:
                topic = _clean_topic(match.group(2))
                if 4 <= len(topic) <= 140 and topic not in numbered_topics:
                    numbered_topics.append(topic)

        if numbered_topics:
            modules = [{
                "module_number": 1,
                "title": "Extracted Syllabus Concepts",
                "topics": numbered_topics,
            }]

    modules = [module for module in modules if module["topics"]]

    for module in modules:
        module["topics"] = module["topics"][:100]

    return modules