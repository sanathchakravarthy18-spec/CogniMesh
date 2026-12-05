import re

import pymupdf


def _clean_extracted_text(text):
    text = text.replace("\u00ad", "")
    text = text.replace("\r", "")

    lines = []
    for line in text.splitlines():
        line = re.sub(r"\s+", " ", line).strip()
        if line:
            lines.append(line)

    if not lines:
        return ""

    # Remove repeated PDF headers and footers.
    line_counts = {}
    for line in lines:
        line_counts[line] = line_counts.get(line, 0) + 1

    repeated = {
        line for line, count in line_counts.items()
        if count >= 2 and len(line) <= 120
    }

    cleaned = [line for line in lines if line not in repeated]

    # Join orphaned text lines caused by narrow PDF columns, but retain
    # likely headings and list items as separate lines.
    paragraph_lines = []
    for line in cleaned:
        line_kind = bool(re.match(r"^(?:[A-Z][A-Z &-]{4,}|(?:MODULE|UNIT|CHAPTER)\s*\d+|\d+[.)]\s+|[-•*]\s+)", line, re.I))
        if paragraph_lines and paragraph_lines[-1] and not line_kind:
            previous = paragraph_lines[-1]
            if not re.search(r"[.!?:]$", previous):
                paragraph_lines[-1] = f"{previous} {line}"
                continue
        paragraph_lines.append(line)

    return "\n".join(paragraph_lines)


def extract_pdf_text(pdf_path):
    """Extract readable, cleaned text in page and block reading order."""
    document = pymupdf.open(pdf_path)
    extracted_text = []

    try:
        for page_number, page in enumerate(document, start=1):
            blocks = page.get_text("blocks", sort=True)
            block_lines = []

            for block in blocks:
                if len(block) < 7:
                    continue
                block_text = str(block[4]).strip()
                if block_text:
                    block_lines.append(block_text)

            page_text = "\n".join(block_lines)
            if not page_text.strip():
                page_text = page.get_text("text")

            if page_text.strip():
                extracted_text.append(f"\n--- Page {page_number} ---\n{page_text}")
    finally:
        document.close()

    full_text = _clean_extracted_text("\n".join(extracted_text))

    if len(full_text.strip()) < 40:
        raise ValueError(
            "No readable text could be extracted. This PDF may be scanned or contain only images."
        )

    return full_text
