from sentence_transformers import SentenceTransformer
import numpy as np
from transformers import pipeline

from src.vector_store import load_index

# Load embedding model
embed_model = SentenceTransformer(
    "sentence-transformers/all-MiniLM-L6-v2"
)

# Load FAISS index
index, chunks = load_index()

# Load working LLM model
generator = pipeline(
    "text-generation",
    model="TinyLlama/TinyLlama-1.1B-Chat-v1.0",
    device=0
)


def retrieve(query, k=5):

    query_embedding = embed_model.encode([query])

    distances, indices = index.search(
        np.array(query_embedding),
        k
    )

    results = []

    for idx in indices[0]:
        results.append(
            chunks[idx]["text"])

    return results


def generate_answer(query):

    contexts = retrieve(query)

    context_text = "\n\n".join(contexts)

    prompt = f"""
You are a research assistant.

Use the context below to answer the question.

Context:
{context_text}

Question:
{query}

Answer:
"""

    output = generator(
        prompt,
        max_new_tokens=300
    )

    result = output[0]["generated_text"]

    # Clean output
    if "Answer:" in result:
        result = result.split("Answer:")[-1]

    return result.strip()