import re


def build_modules(extracted_text):
    modules = []
    current_module = None

    for line in extracted_text.splitlines():
        line = line.strip()

        if not line:
            continue

        match = re.match(
            r"MODULE\s+(\d+)\s*:\s*(.+)",
            line,
            re.IGNORECASE
        )

        if match:
            current_module = {
                "module_number": int(match.group(1)),
                "title": match.group(2).strip(),
                "topics": []
            }
            modules.append(current_module)

        elif current_module and line.startswith("-"):
            topic = line.lstrip("- ").strip()

            if topic:
                current_module["topics"].append(topic)

    return modules