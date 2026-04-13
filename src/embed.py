from sentence_transformers import SentenceTransformer
import numpy as np

model = SentenceTransformer(
    "sentence-transformers/all-MiniLM-L6-v2"
)


def generate_embeddings(chunks):

    texts = [c["text"] for c in chunks]

    embeddings = model.encode(
        texts,
        show_progress_bar=True
    )

    return np.array(embeddings)