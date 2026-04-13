# src/down.py

import arxiv
import os
import time

SAVE_DIR = "data"

os.makedirs(SAVE_DIR, exist_ok=True)

# Use new client API (no deprecation warning)
client = arxiv.Client(
    page_size=50,
    delay_seconds=3,  # important (prevents 429)
)

search = arxiv.Search(
    query="transformer neural network",
    max_results=100,
    sort_by=arxiv.SortCriterion.Relevance
)

count = 0

for result in client.results(search):

    file_path = os.path.join(
        SAVE_DIR,
        f"paper_{count}.pdf"
    )

    try:

        print(f"Downloading {count}: {result.title}")

        result.download_pdf(
            dirpath=SAVE_DIR,
            filename=f"paper_{count}.pdf"
        )

        count += 1

        # Extra delay (very important)
        time.sleep(3)

    except Exception as e:

        print("Error downloading:", e)

        # wait longer if error
        time.sleep(10)

print("Download completed!")