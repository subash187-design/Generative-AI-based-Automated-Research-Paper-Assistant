import pdfplumber
import os
from tqdm import tqdm

DATA_PATH = "data"


def extract_text_from_pdf(pdf_path):
    text = ""

    try:
        with pdfplumber.open(pdf_path) as pdf:
            for page in pdf.pages:
                text += page.extract_text() or ""

    except Exception as e:
        print("Error reading:", pdf_path)

    return text


def load_all_pdfs():
    documents = []

    files = os.listdir(DATA_PATH)

    for file in tqdm(files):

        if file.endswith(".pdf"):

            path = os.path.join(DATA_PATH, file)

            text = extract_text_from_pdf(path)

            documents.append({
                "paper_id": file,
                "text": text
            })

    return documents


if __name__ == "__main__":

    docs = load_all_pdfs()

    print("Total PDFs Loaded:", len(docs))