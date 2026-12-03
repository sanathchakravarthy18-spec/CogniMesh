
import fitz


def extract_pdf_text(pdf_path):
    """
    Extract text from a syllabus PDF.
    Returns the extracted text as a string.
    """

    document = fitz.open(pdf_path)

    extracted_text = []

    for page_number, page in enumerate(document, start=1):
        page_text = page.get_text("text")

        if page_text.strip():
            extracted_text.append(
                f"\n--- Page {page_number} ---\n{page_text}"
            )

    document.close()

    full_text = "\n".join(extracted_text)

    if not full_text.strip():
        raise ValueError(
            "No readable text found. This PDF may be scanned."
        )

    return full_text

